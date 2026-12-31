"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let cliente: SupabaseClient | null = null;

/**
 * Cliente Supabase no navegador, com a sessão de quem está logado (RLS se aplica).
 * Usado só para enviar arquivos direto ao Storage e para o quadro ao vivo.
 * URL e chave pública vêm do servidor (a chave pública pode ficar no navegador).
 */
export function supabaseNavegador(url: string, chave: string) {
  cliente ??= createBrowserClient(url, chave);
  return cliente;
}
