import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { configSupabase } from "@/lib/supabase/config";

/**
 * Recebe leads do site, de anúncios (via Zapier/Make) ou de qualquer formulário.
 * POST /api/leads?chave=SUA_CHAVE   corpo JSON ou formulário: nome, telefone, email, origem, mensagem
 */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Chave",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(req: NextRequest) {
  let corpo: Record<string, unknown> = {};
  try {
    const tipo = req.headers.get("content-type") ?? "";
    corpo = tipo.includes("application/json") ? await req.json() : Object.fromEntries((await req.formData()).entries());
  } catch {
    return NextResponse.json({ ok: false, erro: "Corpo inválido" }, { status: 400, headers: CORS });
  }
  const campo = (...nomes: string[]) => {
    for (const n of nomes) { const v = corpo[n]; if (typeof v === "string" && v.trim()) return v.trim(); }
    return null;
  };
  const chave = req.nextUrl.searchParams.get("chave") ?? req.headers.get("x-chave") ?? "";

  const { url, chave: publica } = configSupabase();
  const supabase = createClient(url, publica, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.rpc("receber_lead", {
    p_chave: chave,
    p_nome: campo("nome", "name", "full_name") ?? "",
    p_telefone: campo("telefone", "phone", "phone_number", "whatsapp") ?? "",
    p_email: campo("email"),
    p_origem: campo("origem", "source") ?? "site",
    p_mensagem: campo("mensagem", "message", "observacoes"),
  });
  if (error) {
    const m = error.message;
    const status = /Chave inválida/.test(m) ? 401 : /Limite/.test(m) ? 429 : /obrigatórios/.test(m) ? 400 : 500;
    return NextResponse.json({ ok: false, erro: status === 500 ? "Erro ao salvar" : m.replace(/^.*?: /, "") }, { status, headers: CORS });
  }
  return NextResponse.json({ ok: true, id: data }, { status: 201, headers: CORS });
}
