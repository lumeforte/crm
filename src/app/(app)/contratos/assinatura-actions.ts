"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { preencherModelo } from "@/lib/contrato";
import { sha256 } from "@/lib/hash";
import { erroAmigavel, type Resultado } from "@/lib/resultado";

/** Gera o link de assinatura do contrato (e marca como enviado). */
export async function criarLinkAssinatura(contratoId: string): Promise<Resultado & { link?: string }> {
  const supabase = await supabaseServer();
  const { data: c } = await supabase.from("contratos")
    .select("id, status, dados, modelo:contrato_modelos(corpo)").eq("id", contratoId).maybeSingle();
  if (!c) return { ok: false, erro: "Contrato não encontrado." };
  const { texto, faltando } = preencherModelo((c.modelo as unknown as { corpo: string }).corpo, c.dados as Record<string, unknown>);
  if (faltando.length) return { ok: false, erro: `Complete antes de enviar: ${faltando.join(", ")}.` };

  // um link ativo por vez
  await supabase.from("assinaturas").update({ cancelado_em: new Date().toISOString() })
    .eq("contrato_id", contratoId).is("assinado_em", null).is("cancelado_em", null);
  const { data, error } = await supabase.from("assinaturas")
    .insert({ contrato_id: contratoId, texto_sha256: sha256(texto) }).select("token").single();
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  if (c.status === "rascunho") await supabase.from("contratos").update({ status: "enviado" }).eq("id", contratoId);

  const h = await headers();
  const origem = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  revalidatePath(`/contratos/${contratoId}`);
  return { ok: true, link: `${origem}/assinar/${data.token}` };
}

export async function cancelarLinkAssinatura(contratoId: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("assinaturas").update({ cancelado_em: new Date().toISOString() })
    .eq("contrato_id", contratoId).is("assinado_em", null).is("cancelado_em", null);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath(`/contratos/${contratoId}`);
  return { ok: true };
}
