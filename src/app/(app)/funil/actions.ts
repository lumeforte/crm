"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";

import { erroAmigavel, type Resultado } from "@/lib/resultado";
import { lerNumero } from "@/lib/formato";
export type { Resultado };

/** Move o card. As regras (motivo de perda, data da venda, abrir engenharia) rodam no banco. */
export async function moverCard(cardId: string, etapaId: string, motivo?: string, dataVenda?: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("mover_card", {
    p_card: cardId,
    p_etapa: etapaId,
    p_motivo: motivo ?? null,
    p_data_venda: dataVenda ?? null,
  });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function novoCard(funil: string, form: FormData): Promise<Resultado> {
  const nome = String(form.get("nome") ?? "").trim();
  const telefone = String(form.get("telefone") ?? "").trim();
  const origem = String(form.get("origem") ?? "") || null;
  const contaLuz = lerNumero(String(form.get("conta_luz") ?? ""));
  if (!nome) return { ok: false, erro: "Informe o nome do cliente." };
  if (!telefone) return { ok: false, erro: "Informe o telefone." };

  const eu = await usuarioAtual();
  const supabase = await supabaseServer();

  const { data: cliente, error: e1 } = await supabase
    .from("clientes").insert({ nome, telefone }).select("id").single();
  if (e1) return { ok: false, erro: erroAmigavel(e1.message) };

  const { data: card, error: e2 } = await supabase
    .from("cards")
    .insert({ cliente_id: cliente.id, unidade_id: eu.unidade_id, origem, conta_luz: contaLuz })
    .select("id").single();
  if (e2) return { ok: false, erro: erroAmigavel(e2.message) };

  const { data: etapa } = await supabase
    .from("etapas").select("id").eq("funil_id", funil).order("ordem").limit(1).single();
  if (etapa) {
    const { error: e3 } = await supabase.rpc("mover_card", { p_card: card.id, p_etapa: etapa.id });
    if (e3) return { ok: false, erro: erroAmigavel(e3.message) };
  }
  revalidatePath("/", "layout");
  return { ok: true, id: card.id };
}

/** Registra ligação/WhatsApp/visita — é isso que zera o alerta de "sem contato". */
export async function registrarAtividade(cardId: string, tipo: "ligacao" | "whatsapp" | "visita" | "email" | "reuniao" | "nota", descricao?: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("atividades").insert({ card_id: cardId, tipo, descricao: descricao ?? null });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Lead qualificado → vendedor. O card entra em Vendas e fica como convertido em Leads. */
export async function enviarParaVendas(cardId: string, vendedorId: string, agendadoEm?: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("enviar_para_vendas", {
    p_card: cardId,
    p_vendedor: vendedorId,
    p_agendado_em: agendadoEm ? `${agendadoEm}:00-03:00` : null,
  });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}
