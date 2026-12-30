"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { erroAmigavel, type Resultado } from "@/lib/resultado";

const TIPOS = ["ligacao", "proposta", "visita", "followup", "prospeccao"] as const;
export type TipoContagem = (typeof TIPOS)[number];

/** +1 na contagem do dia. */
export async function contar(tipo: TipoContagem): Promise<Resultado> {
  if (!TIPOS.includes(tipo)) return { ok: false, erro: "Tipo inválido." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("contagens").insert({ tipo });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/hoje");
  return { ok: true };
}

/** −1: desfaz o registro mais recente de hoje desse tipo (só os feitos pelo botão). */
export async function descontar(tipo: TipoContagem): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { data: claims } = await supabase.auth.getClaims();
  const { data } = await supabase.from("contagens").select("id")
    .eq("autor_id", claims?.claims?.sub ?? "").eq("tipo", tipo)
    .gte("criado_em", new Date(Date.now() - 86_400_000).toISOString())
    .order("criado_em", { ascending: false }).limit(1).maybeSingle();
  if (!data) return { ok: false, erro: "Não há registro manual para desfazer." };
  const { error } = await supabase.from("contagens").delete().eq("id", data.id);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/hoje");
  return { ok: true };
}
