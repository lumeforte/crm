"use server";

import { supabaseServer } from "@/lib/supabase/server";
import { erroAmigavel, type Resultado } from "@/lib/resultado";
import { PADROES_CONTRATO } from "@/lib/contrato-padroes";
import { gerarContrato } from "../../cards/[id]/actions";
import { propostaRapida } from "../../propostas/actions";
import { lerNumero } from "@/lib/formato";

const texto = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const ouNulo = (v: string) => v || null;

/** Contrato a partir de uma proposta: completa o cadastro do cliente e gera com os textos padrão. */
export async function contratoRapido(propostaId: string, f: FormData): Promise<Resultado> {
  const supabase = await supabaseServer();
  const [{ data: proposta }, { data: modelo }] = await Promise.all([
    supabase.from("propostas").select("id, card:cards(id, cliente_id)").eq("id", propostaId).maybeSingle(),
    supabase.from("contrato_modelos").select("id").eq("ativo", true).order("versao", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const card = proposta?.card as unknown as { id: string; cliente_id: string } | null;
  if (!proposta || !card) return { ok: false, erro: "Proposta não encontrada." };
  if (!modelo) return { ok: false, erro: "Não há modelo de contrato ativo. Peça ao administrador em Contratos → Modelos." };
  if (!texto(f, "forma_pagamento")) return { ok: false, erro: "Informe a forma de pagamento." };

  const documento = texto(f, "documento").replace(/[^\d]/g, "");
  if (documento && documento.length !== 11 && documento.length !== 14) {
    return { ok: false, erro: "CPF deve ter 11 números e CNPJ, 14." };
  }
  if (documento.length === 14 && (!texto(f, "representante_nome") || texto(f, "representante_cpf").replace(/\D/g, "").length !== 11)) {
    return { ok: false, erro: "Para empresa, informe o nome e o CPF (11 números) do representante legal." };
  }
  const { error } = await supabase.from("clientes").update({
    tipo_pessoa: documento.length === 14 ? "pj" : "pf",
    documento: ouNulo(texto(f, "documento")),
    rg: documento.length === 14 ? null : ouNulo(texto(f, "rg")),
    representante_nome: documento.length === 14 ? ouNulo(texto(f, "representante_nome")) : null,
    representante_cpf: documento.length === 14 ? ouNulo(texto(f, "representante_cpf")) : null,
    email: ouNulo(texto(f, "email")),
    cep: ouNulo(texto(f, "cep")),
    logradouro: ouNulo(texto(f, "logradouro")),
    numero: ouNulo(texto(f, "numero")),
    bairro: ouNulo(texto(f, "bairro")),
    cidade: ouNulo(texto(f, "cidade")),
    uf: ouNulo(texto(f, "uf").toUpperCase()),
  }).eq("id", card.cliente_id);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };

  // o modelo já põe o ponto final depois da forma de pagamento
  f.set("forma_pagamento", texto(f, "forma_pagamento").replace(/[.\s]+$/, ""));
  f.set("proposta_id", propostaId);
  f.set("modelo_id", modelo.id);
  for (const [campo, padrao] of Object.entries(PADROES_CONTRATO)) {
    if (!texto(f, campo)) f.set(campo, String(padrao));
  }
  return gerarContrato(card.id, f);
}

/**
 * Contrato direto, sem proposta antes: nome, telefone, CPF/CNPJ, CEP, placas, valor e pagamento.
 * Cria o cliente no funil de Vendas, a proposta (para o histórico e os cálculos) e o contrato.
 */
export async function contratoDireto(f: FormData): Promise<Resultado> {
  if (!texto(f, "nome") || !texto(f, "telefone")) return { ok: false, erro: "Informe nome e telefone do cliente." };
  const documento = texto(f, "documento").replace(/[^\d]/g, "");
  if (documento.length !== 11 && documento.length !== 14) return { ok: false, erro: "Informe o CPF (11 números) ou CNPJ (14 números): ele é usado na assinatura." };
  if (!texto(f, "cep") || !texto(f, "numero")) return { ok: false, erro: "Informe o CEP e o número do endereço da instalação." };
  if (!lerNumero(texto(f, "qtd_modulos")) || !lerNumero(texto(f, "potencia_modulo_w"))) return { ok: false, erro: "Informe a quantidade de placas e os watts de cada uma." };
  if (!lerNumero(texto(f, "valor"))) return { ok: false, erro: "Informe o valor do contrato." };
  if (!texto(f, "forma_pagamento")) return { ok: false, erro: "Informe a forma de pagamento." };

  const proposta = await propostaRapida(f);
  if (!proposta.ok || !proposta.id) return proposta.ok ? { ok: false, erro: "Não foi possível criar a proposta." } : proposta;
  const contrato = await contratoRapido(proposta.id, f);
  if (!contrato.ok) return { ok: false, erro: `O cliente e a proposta foram criados, mas o contrato não: ${contrato.erro} Abra Contratos → Novo contrato para tentar de novo.` };
  return contrato;
}
