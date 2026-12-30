import type { SupabaseClient } from "@supabase/supabase-js";
import { dataHora } from "./formato";

/** Texto de aviso se o responsável já tem compromisso perto desse horário (ou null). */
export async function avisoConflito(supabase: SupabaseClient, responsavel: string | null, quando: string | null, cardId?: string) {
  if (!responsavel || !quando) return null;
  const { data } = await supabase.rpc("conflitos_agenda", { p_responsavel: responsavel, p_quando: quando, p_card: cardId ?? null });
  const lista = (data ?? []) as { cliente: string; agendado_em: string }[];
  if (!lista.length) return null;
  return `Atenção: conflito de agenda com ${lista.map((c) => `${c.cliente} (${dataHora(c.agendado_em).slice(-5)})`).join(", ")}.`;
}
