"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { lerNumero } from "@/lib/formato";
import { erroAmigavel, type Resultado } from "@/lib/resultado";

/** Salva as metas de 12 meses para "todas as unidades" (unidade vazia) ou uma unidade. Campo vazio = usa a regra de cima. */
export async function salvarMetasMes(unidadeId: string | null, f: FormData): Promise<Resultado> {
  const supabase = await supabaseServer();
  const meses = f.getAll("mes").map(String).filter((m) => /^\d{4}-\d{2}$/.test(m));
  for (const mes of meses) {
    const u = lerNumero(String(f.get(`u_${mes}`) ?? ""));
    const v = lerNumero(String(f.get(`v_${mes}`) ?? ""));
    let q = supabase.from("metas_mes").delete().eq("mes", mes);
    q = unidadeId ? q.eq("unidade_id", unidadeId) : q.is("unidade_id", null);
    const { error: e1 } = await q;
    if (e1) return { ok: false, erro: erroAmigavel(e1.message) };
    if (u === null && v === null) continue;
    const { error } = await supabase.from("metas_mes").insert({ mes, unidade_id: unidadeId, faturamento_unidade: u, faturamento_vendedor: v });
    if (error) return { ok: false, erro: erroAmigavel(error.message) };
  }
  revalidatePath("/", "layout");
  return { ok: true, mensagem: "Metas salvas." };
}
