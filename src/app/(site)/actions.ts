"use server";

import { createClient } from "@supabase/supabase-js";
import { configSupabase } from "@/lib/supabase/config";

export type EstadoContato = { ok: boolean; erro?: string } | null;

const TIPOS = ["residencial", "comercial", "rural", "industrial"];

/** Formulário do site: vira lead no funil Leads do CRM (origem "site"). */
export async function enviarContato(_: EstadoContato, f: FormData): Promise<EstadoContato> {
  // armadilhas simples contra robôs: campo escondido preenchido ou envio rápido demais
  if (String(f.get("empresa_site") ?? "")) return { ok: true };
  const inicio = Number(f.get("t") ?? 0);
  if (inicio && Date.now() - inicio < 2500) return { ok: true };

  const nome = String(f.get("nome") ?? "").trim();
  const telefone = String(f.get("telefone") ?? "").trim();
  const cidade = String(f.get("cidade") ?? "").trim();
  const tipo = String(f.get("tipo") ?? "");
  const conta = Number(String(f.get("conta") ?? "").replace(/\./g, "").replace(",", "."));
  const consentimento = f.get("consentimento") === "on";

  if (nome.length < 2) return { ok: false, erro: "Informe seu nome." };
  const digitos = telefone.replace(/\D/g, "");
  if (digitos.length < 10 || digitos.length > 13) return { ok: false, erro: "Informe um WhatsApp válido com DDD." };

  const { url, chave } = configSupabase();
  const supabase = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await supabase.rpc("receber_lead_site", {
    p_nome: nome.slice(0, 200),
    p_telefone: telefone.slice(0, 40),
    p_cidade: cidade.slice(0, 80) || null,
    p_conta_luz: Number.isFinite(conta) && conta > 0 ? conta : null,
    p_tipo: TIPOS.includes(tipo) ? tipo : null,
    p_consentimento: consentimento,
    p_mensagem: null,
  });
  if (error) {
    console.error("Lead do site:", error.message);
    if (/Limite/.test(error.message)) return { ok: false, erro: "Recebemos muitos contatos agora. Tente de novo em alguns minutos ou chame no WhatsApp." };
    if (/Informe/.test(error.message)) return { ok: false, erro: error.message.replace(/^.*?Informe/, "Informe") + "." };
    return { ok: false, erro: "Não conseguimos enviar agora. Tente de novo em instantes." };
  }
  return { ok: true };
}
