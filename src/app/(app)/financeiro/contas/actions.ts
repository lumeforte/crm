"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { lerNumero } from "@/lib/formato";
import { erroAmigavel, type Resultado } from "@/lib/resultado";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;
const atualizar = () => revalidatePath("/financeiro", "layout");

export async function novaConta(f: FormData): Promise<Resultado> {
  const valor = lerNumero(t(f, "valor"));
  if (!t(f, "descricao")) return { ok: false, erro: "Descreva a conta." };
  if (valor === null || valor < 0) return { ok: false, erro: "Digite o valor." };
  if (!t(f, "vencimento")) return { ok: false, erro: "Informe o vencimento." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("contas_pagar").insert({
    descricao: t(f, "descricao"), categoria: t(f, "categoria") ?? "outros", fornecedor_id: t(f, "fornecedor_id"),
    unidade_id: t(f, "unidade_id"), valor, vencimento: t(f, "vencimento"), pago_em: f.get("pago") === "on" ? t(f, "vencimento") : null,
  });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  atualizar();
  return { ok: true, mensagem: "Conta lançada." };
}

export async function novaContaFixa(f: FormData): Promise<Resultado> {
  const valor = lerNumero(t(f, "valor"));
  const dia = lerNumero(t(f, "dia_vencimento"));
  if (!t(f, "descricao")) return { ok: false, erro: "Descreva a conta (ex.: Aluguel da loja)." };
  if (valor === null || valor < 0) return { ok: false, erro: "Digite o valor." };
  if (!dia || dia < 1 || dia > 31) return { ok: false, erro: "Dia de vencimento entre 1 e 31." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("contas_fixas").insert({
    descricao: t(f, "descricao"), categoria: t(f, "categoria") ?? "outros", fornecedor_id: t(f, "fornecedor_id"),
    unidade_id: t(f, "unidade_id"), valor, dia_vencimento: Math.round(dia),
  });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  atualizar();
  return { ok: true, mensagem: "Conta fixa cadastrada. No começo de cada mês, clique em “Lançar contas fixas do mês” (o aviso lembra você)." };
}

export async function gerarFixas(mes: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("gerar_contas_fixas", { p_mes: mes });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  atualizar();
  return { ok: true, mensagem: data ? `${data} conta(s) fixa(s) lançada(s).` : "As contas fixas do mês já estavam lançadas." };
}

export async function pagarConta(id: string, pago: boolean): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("contas_pagar").update({ pago_em: pago ? new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10) : null }).eq("id", id);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  atualizar();
  return { ok: true };
}

export async function excluirConta(id: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("contas_pagar").delete().eq("id", id);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  atualizar();
  return { ok: true };
}

export async function alternarFixa(id: string, ativo: boolean): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("contas_fixas").update({ ativo }).eq("id", id);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  atualizar();
  return { ok: true };
}
