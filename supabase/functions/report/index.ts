import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
// Supabase автоматически прокидывает SUPABASE_SERVICE_ROLE_KEY;
// старое имя SUPABASE_SERVICE_ROLE оставлено для совместимости.
const SUPABASE_SERVICE_ROLE =
  Deno.env.get("SUPABASE_SERVICE_ROLE") ??
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
  "";

console.log("[report] env check", {
  hasSupabaseUrl: Boolean(SUPABASE_URL),
  hasServiceRole: Boolean(SUPABASE_SERVICE_ROLE),
});

function corsHeaders(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

/**
 * YYYY-MM-DD → начало/конец дня в UTC.
 * Без этого "to" трактуется как полночь, и партии за выбранный последний день не попадают в отчёт.
 */
function normalizeDate(value: string, endOfDay: boolean): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return endOfDay ? `${value}T23:59:59.999Z` : `${value}T00:00:00.000Z`;
  }
  return value;
}

serve(async (req) => {
  const origin = req.headers.get("origin");
  console.log("[report] request", { method: req.method, origin });

  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(origin),
    });
  }

  try {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE) {
      console.error("[report] server misconfigured: missing env vars", {
        hasSupabaseUrl: Boolean(SUPABASE_URL),
        hasServiceRole: Boolean(SUPABASE_SERVICE_ROLE),
      });
      return new Response(
        JSON.stringify({ error: "Server misconfigured: missing env vars" }),
        {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
        },
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      console.warn("[report] missing Authorization header");
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders(req.headers.get("origin")),
        },
      });
    }

    const jwt = authHeader.substring(7);

    // service_role — только на сервере!
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Проверяем JWT и получаем пользователя
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(jwt);
    if (authError || !user) {
      console.warn("[report] invalid token:", authError?.message ?? "no user");
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders(req.headers.get("origin")),
        },
      });
    }

    // Читаем роль пользователя
    const { data: profile } = await supabaseAdmin
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    const role = profile?.role || "student";
    console.log("[report] user resolved", { userId: user.id, role });

    // Парсим тело запроса
    let body: { type?: string; from?: string; to?: string } = {};
    try {
      body = await req.json();
    } catch {
      /* ignore */
    }

    const type = body.type || "rating";
    const from = body.from;
    const to = body.to;
    console.log("[report] request params", { type, from, to, role });

    // ── rating: доступно всем авторизованным ──
    if (type === "rating") {
      const { data, error } = await supabaseAdmin.rpc("get_group_rating");
      if (error) {
        console.error("[report] rpc get_group_rating failed:", error.message);
        throw error;
      }
      console.log("[report] rating rows", {
        count: Array.isArray(data) ? data.length : 0,
      });
      return new Response(JSON.stringify(data || []), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders(req.headers.get("origin")),
        },
      });
    }

    // ── report и csv: только для teacher ──
    if (role !== "teacher") {
      console.warn("[report] forbidden: teacher role required", { role });
      return new Response(
        JSON.stringify({ error: "Forbidden: teacher role required" }),
        {
          status: 403,
          headers: {
            "Content-Type": "application/json",
            ...corsHeaders(req.headers.get("origin")),
          },
        },
      );
    }

    if (type === "report") {
      if (!from || !to) {
        return new Response(
          JSON.stringify({ error: "Missing period (from, to)" }),
          {
            status: 400,
            headers: {
              "Content-Type": "application/json",
              ...corsHeaders(req.headers.get("origin")),
            },
          },
        );
      }
      const pFrom = normalizeDate(from, false);
      const pTo = normalizeDate(to, true);
      const { data, error } = await supabaseAdmin.rpc("get_group_report", {
        p_from: pFrom,
        p_to: pTo,
      });
      if (error) {
        console.error("[report] rpc get_group_report failed:", error.message);
        throw error;
      }
      console.log("[report] report rows", {
        count: Array.isArray(data) ? data.length : 0,
        from,
        to,
        pFrom,
        pTo,
      });
      return new Response(JSON.stringify(data || []), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders(req.headers.get("origin")),
        },
      });
    }

    if (type === "csv") {
      if (!from || !to) {
        return new Response(
          JSON.stringify({ error: "Missing period (from, to)" }),
          {
            status: 400,
            headers: {
              "Content-Type": "application/json",
              ...corsHeaders(req.headers.get("origin")),
            },
          },
        );
      }
      const { data, error } = await supabaseAdmin.rpc("get_group_report_csv", {
        p_from: normalizeDate(from, false),
        p_to: normalizeDate(to, true),
      });
      if (error) {
        console.error("[report] rpc get_group_report_csv failed:", error.message);
        throw error;
      }
      const csv = "\uFEFF" + (data || ""); // BOM для Excel
      console.log("[report] csv generated", { length: csv.length, from, to });
      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="group_report.csv"',
          ...corsHeaders(req.headers.get("origin")),
        },
      });
    }

    // CSV через HTTPS-ссылку: Telegram WebApp.downloadFile умеет скачивать только https-URL.
    // Файл кладём в приватный bucket reports и возвращаем подписанную ссылку.
    if (type === "csv-link") {
      if (!from || !to) {
        return new Response(
          JSON.stringify({ error: "Missing period (from, to)" }),
          {
            status: 400,
            headers: {
              "Content-Type": "application/json",
              ...corsHeaders(req.headers.get("origin")),
            },
          },
        );
      }
      const { data, error } = await supabaseAdmin.rpc("get_group_report_csv", {
        p_from: normalizeDate(from, false),
        p_to: normalizeDate(to, true),
      });
      if (error) {
        console.error("[report] rpc get_group_report_csv failed:", error.message);
        throw error;
      }
      const csv = "\uFEFF" + (data || ""); // BOM для Excel
      const filePath = `${user.id}/group_report.csv`;

      const { error: uploadError } = await supabaseAdmin.storage
        .from("reports")
        .upload(filePath, new Blob([csv], { type: "text/csv;charset=utf-8" }), {
          contentType: "text/csv; charset=utf-8",
          upsert: true,
        });
      if (uploadError) {
        console.error("[report] storage upload failed:", uploadError.message);
        throw uploadError;
      }

      const { data: signed, error: signError } = await supabaseAdmin.storage
        .from("reports")
        .createSignedUrl(filePath, 600, { download: "group_report.csv" });
      if (signError || !signed?.signedUrl) {
        console.error(
          "[report] createSignedUrl failed:",
          signError?.message ?? "no url",
        );
        throw signError ?? new Error("Failed to create signed URL");
      }

      console.log("[report] csv link generated", {
        length: csv.length,
        from,
        to,
        filePath,
      });
      return new Response(
        JSON.stringify({ url: signed.signedUrl, file_name: "group_report.csv" }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            ...corsHeaders(req.headers.get("origin")),
          },
        },
      );
    }

    return new Response(JSON.stringify({ error: "Unknown type" }), {
      status: 400,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders(req.headers.get("origin")),
      },
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : String(err);
    console.error(
      "[report] unhandled error:",
      err instanceof Error ? err.stack : JSON.stringify(err),
    );
    return new Response(
      JSON.stringify({ error: message }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders(req.headers.get("origin")),
        },
      },
    );
  }
});
