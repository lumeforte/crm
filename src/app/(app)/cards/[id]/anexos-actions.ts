"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { erroAmigavel, type Resultado } from "@/lib/resultado";

const CATEGORIAS = ["conta_luz", "documento", "telhado", "projeto", "homologacao", "instalacao", "nota_fiscal", "outro"];

/** Registra no card um arquivo que o navegador já enviou ao Storage. */
export async function registrarAnexo(cardId: string, a: { nome: string; caminho: string; tamanho: number; tipo: string; categoria: string }): Promise<Resultado> {
  if (!a.caminho.startsWith(`${cardId}/`)) return { ok: false, erro: "Arquivo inválido." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("anexos").insert({
    card_id: cardId, nome: a.nome.slice(0, 200), caminho: a.caminho, tamanho: a.tamanho, tipo_mime: a.tipo,
    categoria: CATEGORIAS.includes(a.categoria) ? a.categoria : "outro",
  });
  if (error) {
    await supabase.storage.from("anexos").remove([a.caminho]); // não deixa arquivo solto
    return { ok: false, erro: erroAmigavel(error.message) };
  }
  await supabase.from("card_eventos").insert({ card_id: cardId, tipo: "anexo", descricao: `Arquivo anexado: ${a.nome}` });
  revalidatePath(`/cards/${cardId}`);
  return { ok: true };
}

export async function excluirAnexo(cardId: string, anexoId: string): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { data: a } = await supabase.from("anexos").select("caminho, nome").eq("id", anexoId).maybeSingle();
  if (!a) return { ok: false, erro: "Arquivo não encontrado." };
  const { error } = await supabase.from("anexos").delete().eq("id", anexoId);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  await supabase.storage.from("anexos").remove([a.caminho]);
  revalidatePath(`/cards/${cardId}`);
  return { ok: true };
}
