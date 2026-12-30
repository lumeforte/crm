"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { supabaseServer } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";
import type { Resultado } from "@/lib/resultado";
import { configSupabase } from "@/lib/supabase/config";

type Link =
  | { tipo: "sessao"; access_token: string; refresh_token: string }
  | { tipo: "codigo"; code: string }
  | { tipo: "hash"; token_hash: string; type: "invite" | "recovery" | "magiclink" | "signup" | "email" };

/** Recebe o que veio no link do e-mail e grava a sessão nos cookies (do lado do servidor). */
export async function entrarPeloLink(link: Link): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } =
    link.tipo === "sessao"
      ? await supabase.auth.setSession({ access_token: link.access_token, refresh_token: link.refresh_token })
      : link.tipo === "codigo"
        ? await supabase.auth.exchangeCodeForSession(link.code)
        : await supabase.auth.verifyOtp({ token_hash: link.token_hash, type: link.type });
  if (error) {
    return { ok: false, erro: /expired|invalid/i.test(error.message)
      ? "Este link expirou ou já foi usado. Peça um novo ao administrador ou use “Esqueci minha senha”."
      : error.message };
  }
  return { ok: true };
}

export async function definirSenha(f: FormData): Promise<Resultado> {
  const senha = String(f.get("senha") ?? "");
  const confirmacao = String(f.get("confirmacao") ?? "");
  const nome = String(f.get("nome") ?? "").trim();
  if (senha.length < 8) return { ok: false, erro: "A senha precisa ter pelo menos 8 caracteres." };
  if (!/[a-zA-Z]/.test(senha) || !/\d/.test(senha)) return { ok: false, erro: "Use letras e números na senha." };
  if (senha !== confirmacao) return { ok: false, erro: "As duas senhas não são iguais." };

  const supabase = await supabaseServer();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return { ok: false, erro: "Sua sessão expirou. Abra o link do e-mail de novo." };

  const { error } = await supabase.auth.updateUser({ password: senha });
  if (error) {
    return { ok: false, erro: /same/i.test(error.message) ? "Escolha uma senha diferente da anterior."
      : /weak|pwned|leaked/i.test(error.message) ? "Essa senha é fraca ou já vazou na internet. Escolha outra." : error.message };
  }
  if (nome) await supabase.from("perfis").update({ nome }).eq("id", claims.claims.sub);
  redirect("/hoje");
}

export async function pedirNovaSenha(f: FormData): Promise<Resultado> {
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, erro: "Digite um e-mail válido." };
  const h = await headers();
  const origem = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  // fluxo "implícito": o link funciona em qualquer aparelho (o padrão só funcionaria no mesmo navegador do pedido)
  const { url, chave } = configSupabase();
  const supabase = createClient(url, chave, { auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false } });
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origem}/auth/confirmar` });
  // mesma resposta exista ou não o e-mail (não revela quem tem conta)
  return { ok: true, mensagem: "Se este e-mail tiver acesso ao CRM, enviamos um link para criar uma nova senha. Confira também o spam." };
}
