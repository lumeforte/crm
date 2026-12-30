"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { erroAmigavel, type Resultado } from "@/lib/resultado";
import { lerNumero } from "@/lib/formato";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;
const n = (f: FormData, k: string) => lerNumero(String(f.get(k) ?? ""));

export async function salvarEmpresa(f: FormData): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("empresa").update({
    razao_social: t(f, "razao_social"), nome_fantasia: t(f, "nome_fantasia") ?? "Lume Forte", cnpj: t(f, "cnpj"),
    endereco: t(f, "endereco"), cidade: t(f, "cidade"), uf: t(f, "uf")?.toUpperCase().slice(0, 2) ?? null,
    telefone: t(f, "telefone"), email: t(f, "email"),
  }).eq("id", 1);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/configuracoes");
  return { ok: true, mensagem: "Dados da empresa salvos. Aparecem nas propostas e nos próximos contratos." };
}

async function salvarConfig(chave: string, valor: Record<string, number>, mensagem: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { data: atual } = await supabase.from("config").select("valor").eq("chave", chave).maybeSingle();
  const { error } = await supabase.from("config").upsert({ chave, valor: { ...((atual?.valor as object) ?? {}), ...valor } });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/", "layout");
  return { ok: true, mensagem };
}

export async function salvarMetas(f: FormData): Promise<Resultado> {
  return salvarConfig("metas", {
    faturamento_mensal_unidade: n(f, "faturamento_mensal_unidade") ?? 0,
    faturamento_mensal_vendedor: n(f, "faturamento_mensal_vendedor") ?? 0,
    ligacoes_dia: n(f, "ligacoes_dia") ?? 0,
    propostas_dia: n(f, "propostas_dia") ?? 0,
    visitas_dia: n(f, "visitas_dia") ?? 0,
    followups_dia: n(f, "followups_dia") ?? 0,
    prospeccoes_dia: n(f, "prospeccoes_dia") ?? 0,
  }, "Metas salvas.");
}

export async function salvarPremissas(f: FormData): Promise<Resultado> {
  const pct = (k: string) => (n(f, k) ?? 0) / 100;
  const valores = {
    tarifa_kwh: n(f, "tarifa_kwh") ?? 0,
    irradiacao_media_kwh_m2_dia: n(f, "irradiacao") ?? 0,
    taxa_desempenho: 1 - pct("perdas"),
    reajuste_tarifa_ano: pct("reajuste"),
    degradacao_modulo_ano: pct("degradacao"),
    anos_analise: n(f, "anos_analise") ?? 25,
  };
  if (valores.tarifa_kwh <= 0 || valores.irradiacao_media_kwh_m2_dia <= 0) return { ok: false, erro: "Tarifa e irradiação precisam ser maiores que zero." };
  if (valores.taxa_desempenho <= 0.4 || valores.taxa_desempenho > 1) return { ok: false, erro: "Perdas do sistema devem ficar entre 0% e 60%." };
  return salvarConfig("premissas_solar", valores, "Premissas salvas. Valem para as próximas propostas.");
}

export async function novaUnidade(f: FormData): Promise<Resultado> {
  const nome = t(f, "nome");
  if (!nome) return { ok: false, erro: "Informe o nome da unidade." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("unidades").insert({ nome, cidade: t(f, "cidade"), uf: t(f, "uf")?.toUpperCase().slice(0, 2) ?? null });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/configuracoes");
  return { ok: true, mensagem: "Unidade criada." };
}

export async function salvarEtapa(id: string, f: FormData): Promise<Resultado> {
  const nome = t(f, "nome");
  if (!nome) return { ok: false, erro: "A etapa precisa de nome." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("etapas").update({ nome, instrucao: t(f, "instrucao"), dias_alerta: n(f, "dias_alerta") }).eq("id", id);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/", "layout");
  return { ok: true, mensagem: "Salvo." };
}

export async function salvarMembro(id: string, f: FormData): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("perfis").update({
    nome: t(f, "nome") ?? undefined,
    papel: t(f, "papel") ?? undefined,
    unidade_id: t(f, "unidade_id"),
    ativo: f.get("ativo") === "on",
  }).eq("id", id);
  if (error) return { ok: false, erro: /Sem permissão/.test(error.message) ? "Só o administrador muda papel, unidade ou acesso." : erroAmigavel(error.message) };
  revalidatePath("/equipe");
  return { ok: true, mensagem: "Salvo." };
}

/** Gera uma chave nova para receber leads (a antiga para de funcionar). Mostra a chave uma única vez. */
export async function gerarChaveLeads(f: FormData): Promise<Resultado & { link?: string }> {
  const { randomBytes, createHash } = await import("node:crypto");
  const chave = randomBytes(24).toString("hex");
  const supabase = await supabaseServer();
  const { error } = await supabase.from("config").update({
    valor: {
      chave_sha256: createHash("sha256").update(chave, "utf8").digest("hex"),
      unidade_id: t(f, "unidade_id"),
      gerada_em: new Date().toISOString(),
    },
  }).eq("chave", "integracao_leads");
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  const { headers } = await import("next/headers");
  const h = await headers();
  const origem = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  revalidatePath("/configuracoes");
  return { ok: true, link: `${origem}/api/leads?chave=${chave}` };
}
