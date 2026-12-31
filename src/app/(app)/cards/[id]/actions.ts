"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { erroAmigavel, type Resultado } from "@/lib/resultado";
import { avisoConflito } from "@/lib/agenda";
import { calcularProposta, PREMISSAS_PADRAO, type Premissas } from "@/lib/solar";
import { dataPorExtenso, reaisPorExtenso, brl, numero, lerNumero } from "@/lib/formato";

const texto = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const textoOuNulo = (f: FormData, k: string) => texto(f, k) || null;
const num = (f: FormData, k: string) => lerNumero(texto(f, k));
/** "2026-12-30T14:00" digitado no navegador → horário de Brasília */
const dataHoraBR = (v: string) => (v ? `${v}:00-03:00` : null);

function atualizar(cardId: string) {
  revalidatePath(`/cards/${cardId}`);
  revalidatePath("/", "layout");
}

export async function salvarCliente(clienteId: string, cardId: string, f: FormData): Promise<Resultado> {
  const nome = texto(f, "nome");
  if (!nome) return { ok: false, erro: "O nome é obrigatório." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("clientes").update({
    nome,
    tipo_pessoa: texto(f, "tipo_pessoa") === "pj" ? "pj" : "pf",
    documento: textoOuNulo(f, "documento"),
    rg: textoOuNulo(f, "rg"),
    representante_nome: textoOuNulo(f, "representante_nome"),
    representante_cpf: textoOuNulo(f, "representante_cpf"),
    telefone: textoOuNulo(f, "telefone"),
    email: textoOuNulo(f, "email"),
    cep: textoOuNulo(f, "cep"),
    logradouro: textoOuNulo(f, "logradouro"),
    numero: textoOuNulo(f, "numero"),
    bairro: textoOuNulo(f, "bairro"),
    cidade: textoOuNulo(f, "cidade"),
    uf: textoOuNulo(f, "uf")?.toUpperCase().slice(0, 2) ?? null,
    consentimento_marketing: f.get("consentimento_marketing") === "on",
  }).eq("id", clienteId);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  atualizar(cardId);
  return { ok: true, mensagem: "Dados do cliente salvos." };
}

export async function salvarNegocio(cardId: string, f: FormData): Promise<Resultado> {
  const supabase = await supabaseServer();
  const dados: Record<string, unknown> = {
    origem: textoOuNulo(f, "origem"),
    conta_luz: num(f, "conta_luz"),
    consumo_kwh: num(f, "consumo_kwh"),
    potencia_kwp: num(f, "potencia_kwp"),
    valor: num(f, "valor"),
    agendado_em: dataHoraBR(texto(f, "agendado_em")),
    observacoes: textoOuNulo(f, "observacoes"),
  };
  const resp = texto(f, "responsavel_id");
  if (resp) dados.responsavel_id = resp;
  const { data: salvo, error } = await supabase.from("cards").update(dados).eq("id", cardId).select("responsavel_id").single();
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  atualizar(cardId);
  const conflito = await avisoConflito(supabase, salvo.responsavel_id, dados.agendado_em as string | null, cardId);
  return { ok: true, mensagem: conflito ? `Negócio atualizado. ${conflito}` : "Negócio atualizado." };
}

export async function registrarContato(cardId: string, f: FormData): Promise<Resultado> {
  const tipo = texto(f, "tipo") || "nota";
  const descricao = textoOuNulo(f, "descricao");
  if (tipo === "nota" && !descricao) return { ok: false, erro: "Escreva a anotação." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("atividades").insert({ card_id: cardId, tipo, descricao });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  atualizar(cardId);
  return { ok: true, mensagem: "Registrado." };
}

export async function novaTarefa(cardId: string, f: FormData): Promise<Resultado> {
  const titulo = texto(f, "titulo");
  if (!titulo) return { ok: false, erro: "Descreva a tarefa." };
  const eu = await usuarioAtual();
  const supabase = await supabaseServer();
  const { error } = await supabase.from("tarefas").insert({
    card_id: cardId,
    titulo,
    prazo: dataHoraBR(texto(f, "prazo")),
    responsavel_id: texto(f, "responsavel_id") || eu.id,
  });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  atualizar(cardId);
  return { ok: true, mensagem: "Tarefa criada." };
}

export async function alternarTarefa(tarefaId: string, cardId: string, concluir: boolean): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("tarefas")
    .update({ concluida_em: concluir ? new Date().toISOString() : null }).eq("id", tarefaId);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  atualizar(cardId);
  revalidatePath("/hoje");
  return { ok: true };
}

export async function novaProposta(cardId: string, f: FormData): Promise<Resultado> {
  const potencia = num(f, "potencia_kwp");
  const valor = num(f, "valor");
  if (!potencia || potencia <= 0) return { ok: false, erro: "Informe a potência do sistema (kWp)." };
  if (!valor || valor <= 0) return { ok: false, erro: "Informe o valor do investimento." };

  const supabase = await supabaseServer();
  const { data: cfg } = await supabase.from("config").select("valor").eq("chave", "premissas_solar").maybeSingle();
  const base: Premissas = { ...PREMISSAS_PADRAO, ...((cfg?.valor as Partial<Premissas>) ?? {}) };
  const premissas: Premissas = {
    ...base,
    tarifa_kwh: num(f, "tarifa_kwh") ?? base.tarifa_kwh,
    irradiacao_media_kwh_m2_dia: num(f, "irradiacao") ?? base.irradiacao_media_kwh_m2_dia,
  };
  const r = calcularProposta(potencia, valor, premissas);

  const equipamento = {
    modulo: texto(f, "modulo"),
    qtd_modulos: num(f, "qtd_modulos"),
    inversor: texto(f, "inversor"),
    qtd_inversores: num(f, "qtd_inversores"),
  };
  const { data, error } = await supabase.from("propostas").insert({
    card_id: cardId,
    potencia_kwp: potencia,
    valor,
    geracao_kwh_mes: Math.round(r.geracaoMensalKwh * 10) / 10,
    payback_anos: r.paybackAnos != null ? Math.round(r.paybackAnos * 10) / 10 : null,
    dados: {
      equipamento,
      premissas,
      consumo_kwh_mes: num(f, "consumo_kwh"),
      validade_dias: num(f, "validade_dias") ?? 10,
      observacoes: textoOuNulo(f, "observacoes"),
      resultado: { economiaPrimeiroAno: r.economiaPrimeiroAno, economiaTotal: r.economiaTotal, fluxo: r.fluxo },
    },
  }).select("id").single();
  if (error) return { ok: false, erro: erroAmigavel(error.message) };

  // o valor e a potência do negócio passam a ser os da última proposta
  await supabase.from("cards").update({ valor, potencia_kwp: potencia }).eq("id", cardId);
  atualizar(cardId);
  revalidatePath("/propostas");
  return { ok: true, id: data.id, mensagem: "Proposta criada." };
}

type Cliente = {
  nome: string; tipo_pessoa: string; documento: string | null;
  rg?: string | null; representante_nome?: string | null; representante_cpf?: string | null; logradouro: string | null; numero: string | null;
  bairro: string | null; cidade: string | null; uf: string | null; cep: string | null;
};

/** "Fulano, CPF 000, RG 000" ou "Empresa X, CNPJ 000, neste ato representada por Fulano, CPF 000". */
function qualificacao(c: Cliente): string | null {
  if (!c.documento) return null; // sem documento, o contrato marca [PREENCHER]
  if (c.tipo_pessoa === "pj") {
    if (!c.representante_nome || !c.representante_cpf) return null;
    return `${c.nome}, pessoa jurídica inscrita no CNPJ sob nº ${c.documento}, neste ato representada por ${c.representante_nome}, CPF ${c.representante_cpf}`;
  }
  return `${c.nome}, CPF ${c.documento}${c.rg ? `, RG ${c.rg}` : ""}`;
}

const enderecoCompleto = (c: Partial<Cliente>) =>
  [
    [c.logradouro, c.numero].filter(Boolean).join(", "),
    c.bairro,
    [c.cidade, c.uf].filter(Boolean).join("/"),
    c.cep ? `CEP ${c.cep}` : null,
  ].filter(Boolean).join(" – ");

export async function gerarContrato(cardId: string, f: FormData): Promise<Resultado> {
  const propostaId = texto(f, "proposta_id");
  const modeloId = texto(f, "modelo_id");
  if (!propostaId) return { ok: false, erro: "Escolha a proposta que o cliente aprovou." };
  if (!modeloId) return { ok: false, erro: "Nenhum modelo de contrato ativo." };

  const supabase = await supabaseServer();
  const [{ data: card }, { data: proposta }, { data: empresa }] = await Promise.all([
    supabase.from("cards").select("id, cliente:clientes(*)").eq("id", cardId).single(),
    supabase.from("propostas").select("*").eq("id", propostaId).single(),
    supabase.from("empresa").select("*").eq("id", 1).maybeSingle(),
  ]);
  if (!card || !proposta) return { ok: false, erro: "Proposta não encontrada." };
  const cliente = card.cliente as unknown as Cliente;
  const eq = (proposta.dados as { equipamento?: Record<string, unknown> })?.equipamento ?? {};
  const valor = Number(proposta.valor ?? 0);

  // Foto dos dados no momento da geração: o contrato não muda se o cadastro mudar depois.
  const dados = {
    cliente: {
      nome: cliente.nome,
      tipo_documento: cliente.tipo_pessoa === "pj" ? "CNPJ" : "CPF",
      documento: cliente.documento,
      endereco: enderecoCompleto(cliente),
      qualificacao: qualificacao(cliente),
      representante_cpf: cliente.tipo_pessoa === "pj" ? cliente.representante_cpf ?? null : null,
    },
    empresa: {
      razao_social: empresa?.razao_social, cnpj: empresa?.cnpj, endereco: empresa?.endereco,
      cidade: empresa?.cidade, uf: empresa?.uf,
    },
    proposta: { numero: proposta.numero },
    sistema: {
      potencia_kwp: numero(Number(proposta.potencia_kwp), 2),
      geracao_kwh_mes: numero(Number(proposta.geracao_kwh_mes), 0),
      modulo: eq.modulo || null,
      qtd_modulos: eq.qtd_modulos ?? null,
      inversor: eq.inversor || "compatível com a potência do sistema, definido no projeto técnico",
      qtd_inversores: eq.qtd_inversores ?? 1,
      endereco_instalacao: texto(f, "endereco_instalacao") || enderecoCompleto(cliente),
    },
    valor: { total: brl(valor, 2), extenso: reaisPorExtenso(valor), forma_pagamento: texto(f, "forma_pagamento") },
    prazo: { instalacao_dias: texto(f, "prazo_instalacao_dias") },
    garantias: texto(f, "garantias"),
    cancelamento: texto(f, "cancelamento"),
    condicoes_especificas: texto(f, "condicoes_especificas"),
    foro: { cidade: texto(f, "foro_cidade") || empresa?.cidade, uf: texto(f, "foro_uf") || empresa?.uf },
    contrato: { data_extenso: dataPorExtenso(new Date()) },
  };

  const { data, error } = await supabase.from("contratos")
    .insert({ card_id: cardId, modelo_id: modeloId, dados }).select("id, numero").single();
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  // o número só existe depois de gravado
  await supabase.from("contratos").update({ dados: { ...dados, contrato: { ...dados.contrato, numero: data.numero } } }).eq("id", data.id);
  atualizar(cardId);
  revalidatePath("/contratos");
  return { ok: true, id: data.id, mensagem: "Contrato gerado." };
}

export async function excluirCard(cardId: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  const [{ count: assinados }, { data: arquivos }] = await Promise.all([
    supabase.from("contratos").select("id", { count: "exact", head: true }).eq("card_id", cardId).eq("status", "assinado"),
    supabase.from("anexos").select("caminho").eq("card_id", cardId),
  ]);
  if (assinados) return { ok: false, erro: "Este cliente tem contrato assinado e não pode ser excluído. Marque como perdido, se for o caso." };
  // os arquivos saem do cofre antes: depois que o card some, ninguém mais teria permissão sobre eles
  if (arquivos?.length) await supabase.storage.from("anexos").remove(arquivos.map((a) => a.caminho));
  const { error } = await supabase.rpc("excluir_card", { p_card: cardId });
  if (error) return { ok: false, erro: /contrato assinado/.test(error.message) ? "Este cliente tem contrato assinado e não pode ser excluído. Marque como perdido, se for o caso." : erroAmigavel(error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}
