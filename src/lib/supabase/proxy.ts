import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { configSupabase } from "./config";

/** Renova a sessão a cada requisição e manda para o login quem não está autenticado. */
export async function atualizarSessao(request: NextRequest) {
  const { url, chave, faltando } = configSupabase();
  if (faltando.length) {
    return new NextResponse(
      `Configuração incompleta: faltam as variáveis ${faltando.join(" e ")}. ` +
        "Na Vercel: Settings → Environment Variables. Depois faça um novo deploy (Deployments → ⋯ → Redeploy).",
      { status: 500, headers: { "content-type": "text/plain; charset=utf-8" } },
    );
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    url,
    chave,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (lista) => {
          lista.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          lista.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const logado = !!data?.claims;
  const caminho = request.nextUrl.pathname;
  const publica = ["/login", "/auth/", "/esqueci-senha", "/assinar/", "/api/leads"].some((p) => caminho.startsWith(p));

  if (!logado && !publica) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return response;
}
