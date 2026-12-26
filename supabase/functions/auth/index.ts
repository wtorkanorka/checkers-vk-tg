import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE")!;
const TELEGRAM_BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN")!;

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

async function validateInitData(
  initData: string,
  botToken: string,
): Promise<{ valid: boolean; user?: TelegramInitUser }> {
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get("hash");
    if (!hash) return { valid: false };
    params.delete("hash");

    const dataCheckString = Array.from(params.entries())
      .map(([key, value]) => `${key}=${value}`)
      .sort()
      .join("\n");

    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(botToken),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const secretKey = await crypto.subtle.sign(
      "HMAC",
      keyMaterial,
      new TextEncoder().encode("WebAppData"),
    );

    const signingKey = await crypto.subtle.importKey(
      "raw",
      secretKey,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );

    const hashStr = hash.replace(/-/g, "+").replace(/_/g, "/");
    const hashBytes = new Uint8Array(
      Array.from(atob(hashStr)).map((c) => c.charCodeAt(0)),
    );

    const valid = await crypto.subtle.verify(
      "HMAC",
      signingKey,
      hashBytes,
      new TextEncoder().encode(dataCheckString),
    );

    if (!valid) return { valid: false };

    const userStr = params.get("user");
    if (!userStr) return { valid: false };
    const user = JSON.parse(decodeURIComponent(userStr));
    return { valid: true, user };
  } catch {
    return { valid: false };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", ...corsHeaders(req.headers.get("origin")) },
    });
  }

  try {
    const { initData }: { initData?: string } = await req.json();
    if (!initData) {
      return new Response(JSON.stringify({ error: "Missing initData" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders(req.headers.get("origin")) },
      });
    }

    const { valid, user } = await validateInitData(initData, TELEGRAM_BOT_TOKEN);
    if (!valid || !user) {
      return new Response(JSON.stringify({ error: "Invalid initData signature" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders(req.headers.get("origin")) },
      });
    }

    const telegramId = String(user.id);
    const email = `${telegramId}@telegram-checkers.local`;
    const displayName = user.first_name || "Игрок";
    const username = user.username || undefined;

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Ищем существующего пользователя в Supabase Auth
    const { data: usersList, error: listError } = await supabaseAdmin.auth.admin.listUsers();
    let authUserId: string | null = null;

    if (!listError && usersList) {
      const existing = usersList.users.find((u) => u.email === email);
      if (existing) authUserId = existing.id;
    }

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
          role: "student",
        },
        email_confirm: true,
      });
      if (createError) {
        return new Response(JSON.stringify({ error: createError.message }), {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders(req.headers.get("origin")) },
        });
      }
      authUserId = created.user?.id ?? null;
    } else {
      // Пользователь существует — обновляем пароль, чтобы клиент мог войти
      await supabaseAdmin.auth.admin.updateUser(authUserId, {
        password: tempPassword,
      });
    }

    // Upsert в public.users (service_role обходит RLS)
    if (authUserId) {
      await supabaseAdmin
        .from("users")
        .upsert(
          {
            id: authUserId,
            telegram_id: parseInt(telegramId, 10),
            display_name: displayName,
            role: "student",
          },
          { onConflict: "telegram_id" },
        );
    }

    if (!authUserId) {
      return new Response(JSON.stringify({ error: "Failed to create auth user" }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders(req.headers.get("origin")) },
      });
    }

    return new Response(
      JSON.stringify({
        email,
        password: tempPassword,
        user: {
          id: authUserId,
          telegram_id: parseInt(telegramId, 10),
          display_name: displayName,
          role: "student",
        },
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders(req.headers.get("origin")) },
      },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders(req.headers.get("origin")) },
      },
    );
  }
});