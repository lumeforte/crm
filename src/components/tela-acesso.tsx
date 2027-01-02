import type { ReactNode } from "react";
import { LogoCompleto, Marca } from "./marca";

/** Moldura das telas sem login: entrar, criar senha, esqueci a senha. */
export function TelaAcesso({ titulo, subtitulo, children }: { titulo: string; subtitulo?: ReactNode; children: ReactNode }) {
  return (
    <main className="grid min-h-screen md:grid-cols-2">
      <section className="hidden flex-col justify-between bg-gradient-to-br from-[#01223f] via-[#011a33] to-[#010f22] p-10 md:flex">
        <LogoCompleto className="w-full max-w-md" />
        <div>
          <h1 className="text-3xl font-semibold leading-tight text-white">
            Cada cliente, do primeiro contato<br />à usina ligada.
          </h1>
          <p className="mt-3 text-lume-100/90">Leads, vendas, engenharia e pós-venda num lugar só.</p>
        </div>
        <p className="text-xs text-forte-100/70">Acesso restrito à equipe Lume Forte.</p>
      </section>
      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 md:hidden"><Marca /></div>
          <h2 className="text-2xl font-semibold text-forte-900">{titulo}</h2>
          {subtitulo && <p className="mb-6 mt-1 text-sm text-slate-600">{subtitulo}</p>}
          {children}
        </div>
      </section>
    </main>
  );
}
