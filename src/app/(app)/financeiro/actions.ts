"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { lerNumero } from "@/lib/formato";
import { erroAmigavel, type Resultado } from "@/lib/resultado";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;

export async function lancarCusto(cardId: string, f: FormData): Promise<Resultado> {
  const valor = lerNumero(t(f, "valor"));
  if (valor === null || valor < 0) return { ok: false, erro: "Digite o valor." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("custos_obra").insert({
    card_id: cardId, categoria: t(f, "categoria") ?? "outros", descricao: t(f, "descricao"),
    fornecedor_id: t(f, "fornecedor_id"), valor, data: t(f, "data") ?? undefined, pago: f.get("pago") === "on",
  });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/financeiro", "layout");
  return { ok: true, mensagem: "Custo lançado." };
}

export async function excluirCusto(id: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("custos_obra").delete().eq("id", id);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/financeiro", "layout");
  return { ok: true };
}

export async function marcarPago(id: string, pago: boolean): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("custos_obra").update({ pago }).eq("id", id);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/financeiro", "layout");
  return { ok: true };
}

export async function salvarComissoes(f: FormData): Promise<Resultado> {
  const supabase = await supabaseServer();
  const padrao = lerNumero(t(f, "padrao_pct"));
  if (padrao === null || padrao < 0 || padrao > 100) return { ok: false, erro: "Comissão padrão deve ficar entre 0 e 100%." };
  const { error: e1 } = await supabase.from("config").update({ valor: { padrao_pct: padrao } }).eq("chave", "comissoes");
  if (e1) return { ok: false, erro: erroAmigavel(e1.message) };

  const definir: { perfil_id: string; pct: number }[] = [];
  const limpar: string[] = [];
  for (const [k, v] of f.entries()) {
    if (!k.startsWith("pct_")) continue;
    const id = k.slice(4);
    const n = lerNumero(String(v));
    if (n === null) limpar.push(id);
    else if (n < 0 || n > 100) return { ok: false, erro: "Os percentuais devem ficar entre 0 e 100%." };
    else definir.push({ perfil_id: id, pct: n });
  }
  if (definir.length) {
    const { error } = await supabase.from("comissao_percentuais").upsert(definir);
    if (error) return { ok: false, erro: erroAmigavel(error.message) };
  }
  if (limpar.length) await supabase.from("comissao_percentuais").delete().in("perfil_id", limpar);
  revalidatePath("/financeiro", "layout");
  return { ok: true, mensagem: "Comissões salvas." };
}
