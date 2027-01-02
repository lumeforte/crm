import { NextResponse, type NextRequest } from "next/server";
import { atualizarSessao } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  // site público (página inicial): não precisa de sessão, então nem consulta o login (carrega mais rápido)
  if (request.nextUrl.pathname === "/") return NextResponse.next();
  try {
    return await atualizarSessao(request);
  } catch (e) {
    // Mostra o motivo (sem chaves) em vez de um "Internal Server Error" mudo
    const motivo = e instanceof Error ? e.message : String(e);
    console.error("Falha no proxy:", e);
    return new NextResponse(`Erro ao iniciar a sessão: ${motivo}`, {
      status: 500,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)"],
};
