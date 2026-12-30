"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { lerNumero } from "@/lib/formato";
import { erroAmigavel, type Resultado } from "@/lib/resultado";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;

export async function salvarFornecedor(f: FormData): Promise<Resultado> {
  const nome = t(f, "nome");
  if (!nome) return { ok: false, erro: "Digite o nome do fornecedor." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("fornecedores").insert({
    nome, cnpj: t(f, "cnpj"), contato: t(f, "contato"), telefone: t(f, "telefone"), email: t(f, "email"),
  });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/compras");
  return { ok: true, mensagem: "Fornecedor cadastrado." };
}

export async function salvarKit(f: FormData): Promise<Resultado> {
  const qtd = lerNumero(t(f, "qtd_modulos"));
  const w = lerNumero(t(f, "modulo_w"));
  if (!t(f, "nome")) return { ok: false, erro: "Dê um nome ao kit (ex.: Kit 5,5 kWp)." };
  if (!qtd || qtd <= 0 || !w || w < 100 || w > 1000) return { ok: false, erro: "Confira a quantidade de placas e os watts de cada placa." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("kits").insert({
    nome: t(f, "nome"), fornecedor_id: t(f, "fornecedor_id"), qtd_modulos: Math.round(qtd), modulo_w: Math.round(w),
    modulo: t(f, "modulo"), inversor: t(f, "inversor"), custo: lerNumero(t(f, "custo")), preco_sugerido: lerNumero(t(f, "preco_sugerido")),
  });
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/compras");
  return { ok: true, mensagem: "Kit cadastrado. Ele já aparece na proposta rápida." };
}

export async function alternarAtivo(tabela: "kits" | "fornecedores", id: string, ativo: boolean): Promise<Resultado> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from(tabela).update({ ativo }).eq("id", id);
  if (error) return { ok: false, erro: erroAmigavel(error.message) };
  revalidatePath("/compras");
  return { ok: true };
}
