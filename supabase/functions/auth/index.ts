import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
// Supabase автоматически прокидывает SUPABASE_SERVICE_ROLE_KEY;
// старое имя SUPABASE_SERVICE_ROLE оставлено для совместимости.
const SUPABASE_SERVICE_ROLE =
  Deno.env.get("SUPABASE_SERVICE_ROLE") ??
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
  "";
const TELEGRAM_BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";

console.log("[auth] env check", {
  hasSupabaseUrl: Boolean(SUPABASE_URL),
  hasServiceRole: Boolean(SUPABASE_SERVICE_ROLE),
  hasTelegramBotToken: Boolean(TELEGRAM_BOT_TOKEN),
});

function corsHeaders(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

type TelegramInitUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
};

/** Декодирует hex-строку (Telegram hash) в байты. */
function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  if (clean.length === 0 || clean.length % 2 !== 0 || /[^0-9a-fA-F]/.test(clean)) {
    throw new Error(`Invalid hex hash: length=${clean.length}`);
  }
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Приводит initData к каноническому виду.
 * Telegram WebApp отдаёт строку вида "query_id=...&user=...&auth_date=...&hash=...",
 * но на случай данных из launch-URL (#tgWebAppData=...&tgWebAppVersion=...) убираем обёртку.
 */
function normalizeInitData(raw: string): string {
  let value = raw.trim();
  for (let i = 0; i < 4; i++) {
    if (value.startsWith("#")) {
      value = value.slice(1);
      continue;
    }
    if (value.startsWith("tgWebAppData=")) {
      value = value.slice("tgWebAppData=".length);
      // В launch-URL после закодированного initData идут &tgWebAppVersion=... и т.п.
      // Внутренние "&" закодированы как %26, поэтому обрезаем по первому сырому "&".
      const amp = value.indexOf("&");
      if (amp !== -1) value = value.slice(0, amp);
      continue;
    }
    break;
  }
  if (/%3D|%26/i.test(value)) {
    try {
      value = decodeURIComponent(value);
    } catch {
      /* ignore */
    }
  }
  return value;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return bytesToHex(new Uint8Array(digest));
}

/** Сравнение байтов за постоянное время. */
function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function validateInitData(
  initDataRaw: string,
  botToken: string,
): Promise<{ valid: boolean; user?: TelegramInitUser }> {
  try {
    const initData = normalizeInitData(initDataRaw);
    const params = new URLSearchParams(initData);
    const hash = params.get("hash");
    if (!hash) {
      console.warn("[auth] validateInitData: hash is missing", {
        initDataLength: initData.length,
        fields: Array.from(params.keys()),
      });
      return { valid: false };
    }
    params.delete("hash");

    const dataCheckString = Array.from(params.entries())
      .map(([key, value]) => `${key}=${value}`)
      .sort()
      .join("\n");

    const encoder = new TextEncoder();

    // По документации Telegram:
    // secret_key = HMAC_SHA256(key="WebAppData", data=bot_token)
    const webAppDataKey = await crypto.subtle.importKey(
      "raw",
      encoder.encode("WebAppData"),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const secretKey = await crypto.subtle.sign(
      "HMAC",
      webAppDataKey,
      encoder.encode(botToken),
    );

    // hash = HMAC_SHA256(key=secret_key, data=data_check_string)
    const secretKeyHandle = await crypto.subtle.importKey(
      "raw",
      secretKey,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const expected = new Uint8Array(
      await crypto.subtle.sign(
        "HMAC",
        secretKeyHandle,
        encoder.encode(dataCheckString),
      ),
    );

    const provided = hexToBytes(hash);
    const valid = timingSafeEqual(expected, provided);

    const authDateRaw = params.get("auth_date");
    const authDateNum = Number(authDateRaw);
    const authAgeSec =
      Number.isFinite(authDateNum) && authDateNum > 0
        ? Math.floor(Date.now() / 1000) - authDateNum
        : null;

    console.log("[auth] validateInitData: check result", {
      valid,
      fields: Array.from(params.keys()).sort(),
      hashLength: hash.length,
      hashLooksHex: /^[0-9a-fA-F]+$/.test(hash),
      expectedHexPrefix: bytesToHex(expected).slice(0, 16),
      providedHexPrefix: hash.slice(0, 16),
      authDate: authDateRaw,
      authAgeSec,
      botTokenLength: botToken.length,
      botTokenFingerprint: (await sha256Hex(botToken)).slice(0, 10),
    });

    if (!valid) {
      console.warn("[auth] validateInitData: invalid signature");
      return { valid: false };
    }

    const userStr = params.get("user");
    if (!userStr) {
      console.warn("[auth] validateInitData: user field is missing");
      return { valid: false };
    }
    // URLSearchParams уже раскодировал значение — повторный decodeURIComponent не нужен.
    const user = JSON.parse(userStr);
    console.log("[auth] validateInitData: signature valid", { userId: user?.id });
    return { valid: true, user };
  } catch (err) {
    console.error(
      "[auth] validateInitData failed:",
      err instanceof Error ? err.stack : String(err),
    );
    return { valid: false };
  }
}

serve(async (req) => {
  const origin = req.headers.get("origin");
  console.log("[auth] request", { method: req.method, origin });

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(origin) });
  }

  if (req.method !== "POST") {
    console.warn("[auth] method not allowed:", req.method);
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
    });
  }

  try {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE || !TELEGRAM_BOT_TOKEN) {
      console.error("[auth] server misconfigured: missing env vars", {
        hasSupabaseUrl: Boolean(SUPABASE_URL),
        hasServiceRole: Boolean(SUPABASE_SERVICE_ROLE),
        hasTelegramBotToken: Boolean(TELEGRAM_BOT_TOKEN),
      });
      return new Response(
        JSON.stringify({ error: "Server misconfigured: missing env vars" }),
        {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
        },
      );
    }

    const { initData }: { initData?: string } = await req.json();
    console.log("[auth] parsed body", {
      hasInitData: Boolean(initData),
      initDataLength: initData?.length ?? 0,
    });
    if (!initData) {
      console.warn("[auth] missing initData in request body");
      return new Response(JSON.stringify({ error: "Missing initData" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
      });
    }

    const { valid, user } = await validateInitData(initData, TELEGRAM_BOT_TOKEN);
    if (!valid || !user) {
      console.warn("[auth] initData validation failed", { valid, hasUser: Boolean(user) });
      return new Response(JSON.stringify({ error: "Invalid initData signature" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
      });
    }

    const telegramId = String(user.id);
    const email = `${telegramId}@telegram-checkers.local`;
    const displayName = user.first_name || "Игрок";
    const username = user.username || undefined;
    console.log("[auth] Telegram user authenticated", { telegramId, username });

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const telegramIdNum = parseInt(telegramId, 10);

    // Ищем существующего пользователя в Supabase Auth
    const { data: usersList, error: listError } = await supabaseAdmin.auth.admin.listUsers();
    let authUserId: string | null = null;
    let existingMetadata: Record<string, unknown> = {};

    if (listError) {
      console.error("[auth] listUsers failed:", listError.message);
    } else if (usersList) {
      const existing = usersList.users.find((u) => u.email === email);
      if (existing) {
        authUserId = existing.id;
        existingMetadata = (existing.user_metadata ?? {}) as Record<string, unknown>;
      }
    }
    console.log("[auth] existing auth user lookup", { found: Boolean(authUserId) });

    // Роль берём из public.users (по умолчанию student; teacher выдаётся в БД)
    const { data: profileRow, error: profileError } = await supabaseAdmin
      .from("users")
      .select("role")
      .eq("telegram_id", telegramIdNum)
      .maybeSingle();
    if (profileError) {
      console.error("[auth] users role lookup failed:", profileError.message);
    }
    const role = profileRow?.role === "teacher" ? "teacher" : "student";
    console.log("[auth] resolved role", { role });

    // Генерируем временный пароль для каждого входа
    const tempPassword = "tg_" + crypto.randomUUID();

    // Создаём в Supabase Auth, если нет
    if (!authUserId) {
      const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password: tempPassword,
        user_metadata: {
          telegram_id: telegramId,
          display_name: displayName,
          username,
          role,
        },
        email_confirm: true,
      });
      if (createError) {
        console.error("[auth] createUser failed:", createError.message);
        return new Response(JSON.stringify({ error: createError.message }), {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders(req.headers.get("origin")) },
        });
      }
      authUserId = created.user?.id ?? null;
      console.log("[auth] auth user created", { authUserId });
    } else {
      // Пользователь существует — обновляем пароль, чтобы клиент мог войти
      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(authUserId, {
        password: tempPassword,
        user_metadata: {
          ...existingMetadata,
          telegram_id: telegramId,
          display_name: displayName,
          username,
          role,
        },
      });
      if (updateError) {
        console.error("[auth] updateUser password failed:", updateError.message);
      } else {
        console.log("[auth] auth user password updated", { authUserId });
      }
    }

    // Upsert в public.users (service_role обходит RLS)
    if (authUserId) {
      const { error: upsertError } = await supabaseAdmin
        .from("users")
        .upsert(
          {
            id: authUserId,
            telegram_id: telegramIdNum,
            display_name: displayName,
            // role не передаём: при конфликте существующая роль (например, teacher) сохраняется,
            // а для новой строки сработает DEFAULT 'student'
          },
          { onConflict: "telegram_id" },
        );
      if (upsertError) {
        console.error("[auth] public.users upsert failed:", upsertError.message);
      } else {
        console.log("[auth] public.users upserted", { authUserId, displayName });
      }
    }

    if (!authUserId) {
      console.error("[auth] failed to create auth user");
      return new Response(JSON.stringify({ error: "Failed to create auth user" }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders(req.headers.get("origin")) },
      });
    }

    console.log("[auth] login prepared", { authUserId, telegramId });

    return new Response(
      JSON.stringify({
        email,
        password: tempPassword,
        user: {
          id: authUserId,
          telegram_id: telegramIdNum,
          display_name: displayName,
          role,
        },
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders(req.headers.get("origin")) },
      },
    );
  } catch (err) {
    console.error(
      "[auth] unhandled error:",
      err instanceof Error ? err.stack : String(err),
    );
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders(req.headers.get("origin")) },
      },
    );
  }
});