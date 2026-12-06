import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE")!;

function corsHeaders(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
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

    // ── rating: доступно всем авторизованным ──
    if (type === "rating") {
      const { data, error } = await supabaseAdmin.rpc("get_group_rating");
      if (error) throw error;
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
      const { data, error } = await supabaseAdmin.rpc("get_group_report", {
        p_from: from,
        p_to: to,
      });
      if (error) throw error;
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
        p_from: from,
        p_to: to,
      });
      if (error) throw error;
      const csv = "\uFEFF" + (data || ""); // BOM для Excel
      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="group_report.csv"',
          ...corsHeaders(req.headers.get("origin")),
        },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown type" }), {
      status: 400,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders(req.headers.get("origin")),
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : String(err),
      }),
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
