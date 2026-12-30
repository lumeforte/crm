import { Fragment, type ReactNode } from "react";

/** Mostra o texto do contrato: # título, ## seção, > aviso, **negrito** e campos [PREENCHER: …] destacados. */
export function TextoContrato({ texto }: { texto: string }) {
  const blocos = texto.trim().split(/\n{2,}/);
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-slate-800">
      {blocos.map((b, i) => {
        if (b.startsWith("# ")) return <h1 key={i} className="pb-2 text-center text-lg font-bold uppercase text-forte-900">{linha(b.slice(2))}</h1>;
        if (b.startsWith("## ")) {
          const [titulo, ...resto] = b.split("\n");
          return (
            <Fragment key={i}>
              <h2 className="pt-3 font-semibold text-forte-900">{linha(titulo.slice(3))}</h2>
              {resto.length > 0 && <p className="whitespace-pre-line">{linha(resto.join("\n"))}</p>}
            </Fragment>
          );
        }
        if (b.startsWith("> ")) return <p key={i} className="rounded-lg bg-lume-50 px-4 py-2 text-sm font-medium text-lume-600 print:hidden">{linha(b.slice(2))}</p>;
        return <p key={i} className="whitespace-pre-line">{linha(b)}</p>;
      })}
    </div>
  );
}

function linha(t: string): ReactNode[] {
  return t.split(/(\*\*[^*]+\*\*|\[PREENCHER: [^\]]+\])/g).map((parte, i) => {
    if (parte.startsWith("**")) return <strong key={i}>{parte.slice(2, -2)}</strong>;
    if (parte.startsWith("[PREENCHER")) return <mark key={i} className="rounded bg-red-100 px-1 text-red-800">{parte}</mark>;
    return <Fragment key={i}>{parte}</Fragment>;
  });
}
