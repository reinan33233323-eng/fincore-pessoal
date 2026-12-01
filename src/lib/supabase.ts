import { createClient } from "@supabase/supabase-js";

// A publishable key is designed to be shipped with the browser application.
// Row Level Security in Supabase is what protects the financial data.
export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "http://127.0.0.1:54321";
export const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "configuracao-pendente";

export const supabase = createClient(supabaseUrl, supabasePublishableKey, { auth: { storageKey: "fincore-pessoal.auth" } });

/**
 * Reads a table with the exact access token validated for the active session.
 * It keeps the financial dashboard from ever falling back to a stale anonymous
 * request when a browser has just restored or changed an authenticated session.
 */
export async function readAuthenticatedRows<T>(table: string, order?: string, allowMissingTable = false): Promise<T[]> {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session) throw new Error("Sessão não encontrada.");
  const rows: T[] = [];
  const pageSize = 1000;
  let offset = 0;

  // PostgREST returns at most 1,000 rows by default. Recurring records can
  // exceed that quickly; fetch every page so old/current months never vanish
  // merely because future installments exist in the same series.
  const primaryKey = table === "cost_centers" ? "name" : "id";
  while (true) {
    const params = new URLSearchParams({
      select: "*",
      limit: String(pageSize),
      offset: String(offset),
    });
    // Equal due dates are common. Every page must use the same unique tie-breaker.
    params.set("order", order ? order + "," + primaryKey + ".asc" : primaryKey + ".asc");
    const response = await fetch(`${supabaseUrl}/rest/v1/${table}?${params.toString()}`, {
      headers: {
        apikey: supabasePublishableKey,
        Authorization: `Bearer ${session.access_token}`,
      },
    });
    const payload = await response.json();
    if (allowMissingTable && response.status === 404 && ["PGRST205","42P01"].includes(payload?.code)) return [];
    if (!response.ok) throw new Error(payload?.message || "Não foi possível ler os dados financeiros.");
    const page = payload as T[];
    rows.push(...page);
    if (page.length < pageSize) return rows;
    offset += pageSize;
  }
}
