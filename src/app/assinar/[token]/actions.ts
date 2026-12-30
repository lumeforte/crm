"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import type { Resultado } from "@/lib/resultado";

export async function assinar(token: string, f: FormData): Promise<Resultado> {
  if (f.get("aceite") !== "on") return { ok: false, erro: "Marque que leu e concorda com o contrato." };
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "desconhecido";
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("assinar_contrato", {
    p_token: token,
    p_nome: String(f.get("nome") ?? ""),
    p_documento: String(f.get("documento") ?? ""),
    p_ip: ip,
    p_navegador: h.get("user-agent") ?? "",
  });
  if (error) {
    const m = error.message;
    return { ok: false, erro: /não confere|nome completo|já foi|expirado|indisponível|inválido/i.test(m) ? m.replace(/^.*?: /, "") : "Não foi possível assinar agora. Tente de novo." };
  }
  revalidatePath(`/assinar/${token}`);
  return { ok: true };
}
