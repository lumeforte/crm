"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { lerNumero } from "@/lib/formato";
import { erroAmigavel, type Resultado } from "@/lib/resultado";
import { ROTULO_COMPRA } from "@/lib/compras";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;

export async function salvarFornecedor(f: FormData): Promise<Resultado> {
  const nome = t(f, "nome");
  if (!nome) return { ok: false, erro: "Digite o nome do fornecedor." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("fornecedores").insert({
    nome, tipo: t(f, "tipo") ?? "distribuidora", cnpj: t(f, "cnpj"), contato: t(f, "contato"), telefone: t(f, "telefone"), email: t(f, "email"),
  });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/compras/cadastros");
  return { ok: true, mensagem: "Fornecedor cadastrado." };
}

export async function salvarKit(f: FormData): Promise<Resultado> {
  const qtd = lerNumero(t(f, "qtd_modulos"));
  const w = lerNumero(t(f, "modulo_w"));
  if (!t(f, "nome")) return { ok: false, erro: "Dê um nome ao kit (ex.: Kit 5,5 kWp)." };
  if (!qtd || qtd <= 0 || !w || w < 100 || w > 1000) return { ok: false, erro: "Confira a quantidade de placas e os watts de cada placa." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("kits").insert({
    nome: t(f, "nome"), fornecedor_id: t(f, "fornecedor_id"), qtd_modulos: Math.round(qtd), modulo_w: Math.round(w),
    modulo: t(f, "modulo"), inversor: t(f, "inversor"), custo: lerNumero(t(f, "custo")), preco_sugerido: lerNumero(t(f, "preco_sugerido")),
  });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/compras/cadastros");
  return { ok: true, mensagem: "Kit cadastrado. Ele já aparece na proposta rápida." };
}

export async function alternarAtivo(tabela: "kits" | "fornecedores", id: string, ativo: boolean): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from(tabela).update({ ativo }).eq("id", id);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/compras/cadastros");
  return { ok: true };
}

// ---------- Funil de compras ----------

const CAMPOS_PEDIDO = ["fornecedor_id", "valor", "pedido_em", "pedido_numero", "vencimento", "nf_numero", "faturado_em",
  "transportadora", "rastreio", "despachado_em", "previsao_entrega", "recebido_em", "descricao", "observacoes", "kwp"];

function camposPedido(f?: FormData | null) {
  const o: Record<string, string | number | null> = {};
  if (!f) return o;
  for (const k of CAMPOS_PEDIDO) if (f.has(k)) o[k] = k === "valor" || k === "kwp" ? lerNumero(t(f, k)) : t(f, k);
  return o;
}

const ERROS_PEDIDO: [string, string][] = [
  ["pedido_tem_fornecedor", "Para o pedido feito, informe a distribuidora, o valor e a data do pedido."],
  ["faturado_tem_nf", "Para faturado, informe o nº da nota fiscal e a data do faturamento."],
  ["transito_tem_despacho", "Para em trânsito, informe a data do despacho."],
  ["entregue_tem_data", "Para entregue, informe a data da entrega."],
];
const erroPedido = (m: string) => ERROS_PEDIDO.find(([k]) => m.includes(k))?.[1] ?? erroAmigavel(m);

function revalidarPedido(id: string) {
  revalidatePath("/compras");
  revalidatePath("/compras/logistica");
  revalidatePath(`/compras/kit/${id}`);
}

/** Leva o pedido para outra etapa, gravando junto os dados que ela exige. */
export async function moverPedido(id: string, status: string, f?: FormData | null): Promise<Resultado> {
  if (!ROTULO_COMPRA[status]) return { ok: false, erro: "Etapa inválida." };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("pedidos_kit").update({ ...camposPedido(f), status }).eq("id", id).select("id");
  if (error) return { ok: false, erro: erroPedido(error.message) };
  if (!data?.length) return { ok: false, erro: "Você não tem permissão para mexer nesta compra." };
  revalidarPedido(id);
  return { ok: true, mensagem: `Compra movida para “${ROTULO_COMPRA[status]}”.` };
}

export async function salvarPedido(id: string, f: FormData): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("pedidos_kit").update(camposPedido(f)).eq("id", id).select("id");
  if (error) return { ok: false, erro: erroPedido(error.message) };
  if (!data?.length) return { ok: false, erro: "Você não tem permissão para mexer nesta compra." };
  revalidarPedido(id);
  return { ok: true, mensagem: "Dados da compra salvos." };
}

export async function salvarCotacao(pedidoId: string, f: FormData): Promise<Resultado> {
  const fornecedor = t(f, "fornecedor_id");
  const valor = lerNumero(t(f, "valor"));
  if (!fornecedor) return { ok: false, erro: "Escolha a distribuidora." };
  if (valor === null || valor <= 0) return { ok: false, erro: "Digite o valor cotado." };
  const prazo = lerNumero(t(f, "prazo_dias"));
  const supabase = await supabaseServer();
  const { error } = await supabase.from("cotacoes").upsert({
    pedido_id: pedidoId, fornecedor_id: fornecedor, valor, prazo_dias: prazo === null ? null : Math.round(prazo),
    condicao: t(f, "condicao"), descricao: t(f, "descricao"),
  }, { onConflict: "pedido_id,fornecedor_id" });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  // primeira cotação: o kit passa para "Em cotação"
  await supabase.from("pedidos_kit").update({ status: "cotando" }).eq("id", pedidoId).eq("status", "a_comprar");
  revalidarPedido(pedidoId);
  return { ok: true, mensagem: "Cotação registrada. Se a distribuidora já estava na lista, o preço foi atualizado." };
}

export async function excluirCotacao(pedidoId: string, cotacaoId: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("cotacoes").delete().eq("id", cotacaoId);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidarPedido(pedidoId);
  return { ok: true };
}

/** Marca a cotação vencedora e já deixa o pedido preenchido com ela. */
export async function escolherCotacao(pedidoId: string, cotacaoId: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { data: cot } = await supabase.from("cotacoes").select("fornecedor_id, valor").eq("id", cotacaoId).single();
  if (!cot) return { ok: false, erro: "Cotação não encontrada." };
  await supabase.from("cotacoes").update({ escolhida: false }).eq("pedido_id", pedidoId).eq("escolhida", true);
  const { error } = await supabase.from("cotacoes").update({ escolhida: true }).eq("id", cotacaoId);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  await supabase.from("pedidos_kit").update({ fornecedor_id: cot.fornecedor_id, valor: cot.valor })
    .eq("id", pedidoId).in("status", ["a_comprar", "cotando"]);
  revalidarPedido(pedidoId);
  return { ok: true, mensagem: "Cotação escolhida. Agora é só registrar o pedido." };
}

// ---------- Compras de materiais ----------

export async function novaCompraMaterial(f: FormData): Promise<Resultado> {
  const descricao = t(f, "descricao");
  const valor = lerNumero(t(f, "valor"));
  if (!descricao) return { ok: false, erro: "Descreva o que foi comprado." };
  if (valor === null || valor < 0) return { ok: false, erro: "Digite o valor." };
  const supabase = await supabaseServer();
  const cardId = t(f, "card_id");
  let unidade = t(f, "unidade_id");
  if (cardId && !unidade) unidade = (await supabase.from("cards").select("unidade_id").eq("id", cardId).single()).data?.unidade_id ?? null;
  const { error } = await supabase.from("compras_materiais").insert({
    descricao, categoria: t(f, "categoria") ?? "outros", fornecedor_id: t(f, "fornecedor_id"), card_id: cardId, unidade_id: unidade,
    valor, comprado_em: t(f, "comprado_em") ?? undefined, vencimento: t(f, "vencimento"), nf_numero: t(f, "nf_numero"),
  });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/compras/materiais");
  const extras = [cardId && "custo da obra", t(f, "vencimento") && "conta a pagar"].filter(Boolean);
  return { ok: true, mensagem: `Compra registrada${extras.length ? ` (lançado também em ${extras.join(" e ")})` : ""}.` };
}

export async function receberMaterial(id: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("compras_materiais").update({ recebido_em: new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }) }).eq("id", id);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/compras/materiais");
  return { ok: true };
}

export async function excluirCompraMaterial(id: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("compras_materiais").delete().eq("id", id);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/compras/materiais");
  return { ok: true, mensagem: "Compra excluída (o custo e a conta ainda não paga também saíram)." };
}
