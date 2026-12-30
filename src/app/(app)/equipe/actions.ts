"use server";

import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { usuarioAtual } from "@/lib/auth";
import { configSupabase } from "@/lib/supabase/config";
import type { Resultado } from "@/lib/resultado";

async function origem() {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
}

/** Cliente sem sessão, só para disparar e-mails de acesso (o link funciona em qualquer aparelho). */
function clienteEmail() {
  const { url, chave } = configSupabase();
  return createClient(url, chave, { auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false } });
}

const emailValido = (e: string) => /^\S+@\S+\.\S+$/.test(e);

/** Convite pelo próprio CRM: a pessoa recebe um link, cria a senha e entra como "Somente leitura". */
export async function convidarMembro(f: FormData): Promise<Resultado> {
  const eu = await usuarioAtual();
  if (!eu.permissoes.includes("usuarios.gerenciar")) return { ok: false, erro: "Só o administrador convida pessoas." };
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const nome = String(f.get("nome") ?? "").trim();
  if (!emailValido(email)) return { ok: false, erro: "Digite um e-mail válido." };
  if (!nome) return { ok: false, erro: "Digite o nome da pessoa." };

  const { error } = await clienteEmail().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, data: { nome }, emailRedirectTo: `${await origem()}/auth/confirmar?criar=1` },
  });
  if (error) {
    if (/signups? not allowed|disabled/i.test(error.message)) {
      return { ok: false, erro: "O Supabase está com cadastro desligado. Ligue em Authentication → Sign In / Providers → Allow new users to sign up, ou convide pelo painel do Supabase." };
    }
    if (/rate|seconds|too many/i.test(error.message)) {
      return { ok: false, erro: "Limite de e-mails do Supabase atingido (o plano grátis manda poucos por hora). Tente de novo mais tarde." };
    }
    return { ok: false, erro: error.message };
  }
  revalidatePath("/equipe");
  return { ok: true, mensagem: `Convite enviado para ${email}. Quando a pessoa criar a senha, ela aparece aqui para você escolher o papel.` };
}

/** Manda para a pessoa um link de criar nova senha (o admin não vê nem define a senha). */
export async function redefinirSenha(email: string): Promise<Resultado> {
  const eu = await usuarioAtual();
  if (!eu.permissoes.includes("usuarios.gerenciar")) return { ok: false, erro: "Só o administrador faz isso." };
  if (!emailValido(email)) return { ok: false, erro: "Essa pessoa não tem e-mail cadastrado." };
  const { error } = await clienteEmail().auth.resetPasswordForEmail(email, { redirectTo: `${await origem()}/auth/confirmar` });
  if (error) return { ok: false, erro: /rate|seconds/i.test(error.message) ? "Limite de e-mails atingido. Tente mais tarde." : error.message };
  return { ok: true, mensagem: `Link de nova senha enviado para ${email}.` };
}
