"use server";

import { supabaseServer } from "@/lib/supabase/server";
import { erroAmigavel, type Resultado } from "@/lib/resultado";
import { lerNumero, numero, paraCampo } from "@/lib/formato";
import { novaProposta } from "../cards/[id]/actions";

const texto = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/**
 * Proposta em uma tela: cliente (novo ou existente) + quantidade de placas + valor.
 * Cria o cliente no funil de Vendas quando for novo e reaproveita o cálculo da proposta completa.
 */
export async function propostaRapida(f: FormData): Promise<Resultado> {
  const qtd = lerNumero(texto(f, "qtd_modulos"));
  const watts = lerNumero(texto(f, "potencia_modulo_w"));
  if (!qtd || qtd <= 0) return { ok: false, erro: "Informe a quantidade de placas." };
  if (!watts || watts <= 0) return { ok: false, erro: "Informe a potência de cada placa (W)." };

  let cardId = texto(f, "card_id");
  if (!cardId) {
    const nome = texto(f, "nome");
    const telefone = texto(f, "telefone");
    if (!nome || !telefone) return { ok: false, erro: "Informe nome e telefone do cliente, ou escolha um cliente que já existe." };
    const supabase = await supabaseServer();
    const { data, error } = await supabase.rpc("criar_lead", {
      p_nome: nome, p_telefone: telefone, p_funil: "vendas", p_origem: texto(f, "origem") || null,
      p_conta_luz: lerNumero(texto(f, "conta_luz")),
    });
    if (error) return { ok: false, erro: erroAmigavel(error.message) };
    cardId = data as string;
  }

  const kwp = (qtd * watts) / 1000;
  f.set("potencia_kwp", paraCampo(Math.round(kwp * 1000) / 1000));
  const modelo = texto(f, "modulo_modelo");
  f.set("modulo", [modelo, `${numero(watts)} W`].filter(Boolean).join(" "));
  return novaProposta(cardId, f);
}
