"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { erroAmigavel, type Resultado } from "@/lib/resultado";

const STATUS = ["rascunho", "enviado", "assinado", "recusado", "cancelado"] as const;

export async function mudarStatusContrato(id: string, status: string): Promise<Resultado> {
  if (!STATUS.includes(status as (typeof STATUS)[number])) return { ok: false, erro: "Status inválido." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("contratos")
    .update({ status, assinado_em: status === "assinado" ? new Date().toISOString() : null }).eq("id", id);
  if (error) return { ok: false, erro: /assinado não pode/.test(error.message) ? "Contrato assinado não pode mais ser alterado." : erroAmigavel(error.message) };
  revalidatePath(`/contratos/${id}`);
  revalidatePath("/contratos");
  return { ok: true, mensagem: "Status atualizado." };
}

export async function novaVersaoModelo(nome: string, f: FormData): Promise<Resultado> {
  const corpo = String(f.get("corpo") ?? "").trim();
  if (corpo.length < 50) return { ok: false, erro: "O texto do contrato está muito curto." };
  const supabase = await supabaseServer();
  const { data: ultima } = await supabase.from("contrato_modelos").select("versao").eq("nome", nome)
    .order("versao", { ascending: false }).limit(1).maybeSingle();
  const versao = (ultima?.versao ?? 0) + 1;
  // contratos já gerados continuam apontando para a versão antiga: nada muda neles
  const { error: e1 } = await supabase.from("contrato_modelos").update({ ativo: false }).eq("nome", nome);
  if (e1) return { ok: false, erro: erroAmigavel(e1.message) };
  const { error } = await supabase.from("contrato_modelos").insert({ nome, versao, corpo, ativo: true });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/contratos/modelos");
  return { ok: true, mensagem: `Versão ${versao} salva e ativada. Os próximos contratos usam esta versão.` };
}

export async function ativarVersao(id: string, nome: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  await supabase.from("contrato_modelos").update({ ativo: false }).eq("nome", nome);
  const { error } = await supabase.from("contrato_modelos").update({ ativo: true }).eq("id", id);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/contratos/modelos");
  return { ok: true };
}
