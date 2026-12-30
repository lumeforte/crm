import Link from "next/link";
import type { ReactNode } from "react";
import { Icone } from "./icone";

/** Peças visuais comuns: cabeçalho de página, cartões, campos e botões. */

export function Cabecalho({ titulo, subtitulo, acoes, voltar }: { titulo: ReactNode; subtitulo?: ReactNode; acoes?: ReactNode; voltar?: string }) {
  return (
    <header className="flex flex-wrap items-end gap-4 px-6 pb-3 pt-8 md:px-10 print:hidden">
      <div className="min-w-0 flex-1">
        {voltar && (
          <Link href={voltar} className="mb-1 inline-block text-sm text-forte-600 hover:underline">← Voltar</Link>
        )}
        <h1 className="truncate text-2xl font-semibold tracking-tight text-forte-900">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-slate-500">{subtitulo}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </header>
  );
}

export function Conteudo({ children, largo = false }: { children: ReactNode; largo?: boolean }) {
  return <main className={`mx-auto w-full ${largo ? "max-w-7xl" : "max-w-5xl"} flex-1 space-y-6 px-6 pb-12 pt-5 md:px-10 print:p-0`}>{children}</main>;
}

export function Cartao({ titulo, acoes, children, className = "" }: { titulo?: ReactNode; acoes?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`cartao ${className}`}>
      {(titulo || acoes) && (
        <div className="flex items-center justify-between gap-3 px-6 pb-1 pt-5">
          {titulo && <h2 className="text-[15px] font-semibold text-forte-900">{titulo}</h2>}
          {acoes}
        </div>
      )}
      <div className="p-6 pt-4">{children}</div>
    </section>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl bg-areia-50 px-4 py-7 text-center text-sm text-slate-500">
      <svg viewBox="0 0 24 24" className="h-6 w-6 text-lume-400" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" aria-hidden="true">
        <path d="M12 3v2m0 14v2M5.6 5.6l1.4 1.4m10 10 1.4 1.4M3 12h2m14 0h2M5.6 18.4 7 17m10-10 1.4-1.4M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z" />
      </svg>
      <p>{children}</p>
    </div>
  );
}

export function Selo({ cor, children }: { cor: string; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cor}`}>{children}</span>;
}

const TONS = {
  lume: "bg-lume-50 text-lume-600",
  forte: "bg-forte-50 text-forte-600",
  azul: "bg-sky-50 text-sky-600",
  rosa: "bg-rose-50 text-rose-600",
  roxo: "bg-violet-50 text-violet-600",
};

export function Indicador({ rotulo, valor, detalhe, icone, tom = "forte", alerta }: {
  rotulo: string; valor: ReactNode; detalhe?: ReactNode; icone?: string; tom?: keyof typeof TONS; alerta?: boolean;
}) {
  return (
    <div className="cartao entrar flex items-start gap-4 p-5">
      {icone && (
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${alerta ? TONS.rosa : TONS[tom]}`}>
          <Icone nome={icone} className="h-5 w-5" />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-slate-500">{rotulo}</p>
        <p className={`mt-0.5 text-2xl font-semibold tracking-tight ${alerta ? "text-rose-700" : "text-forte-900"}`}>{valor}</p>
        {detalhe && <p className="mt-0.5 truncate text-xs text-slate-500">{detalhe}</p>}
      </div>
    </div>
  );
}

export const estiloCampo =
  "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-[0_1px_1px_rgb(16_32_31/0.03)] outline-none focus:border-forte-600 focus:ring-2 focus:ring-forte-100 disabled:bg-slate-50 disabled:text-slate-500";

export function Campo({ rotulo, nome, tipo = "text", valor, obrigatorio, ajuda, desativado, passo, className = "" }: {
  rotulo: string; nome: string; tipo?: string; valor?: string | number | null; obrigatorio?: boolean; ajuda?: string;
  desativado?: boolean; passo?: string; className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="text-sm font-medium text-slate-700">{rotulo}{obrigatorio && <span className="text-red-600"> *</span>}</span>
      <input name={nome} type={tipo} defaultValue={typeof valor === "number" ? String(valor).replace(".", ",") : valor ?? ""} inputMode={typeof valor === "number" ? "decimal" : undefined} required={obrigatorio} disabled={desativado} step={passo} className={estiloCampo} />
      {ajuda && <span className="mt-1 block text-xs text-slate-500">{ajuda}</span>}
    </label>
  );
}

export function Selecao({ rotulo, nome, valor, opcoes, vazio, desativado, className = "" }: {
  rotulo: string; nome: string; valor?: string | null; opcoes: [string, string][]; vazio?: string; desativado?: boolean; className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="text-sm font-medium text-slate-700">{rotulo}</span>
      <select name={nome} defaultValue={valor ?? ""} disabled={desativado} className={estiloCampo}>
        {vazio !== undefined && <option value="">{vazio}</option>}
        {opcoes.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
      </select>
    </label>
  );
}

export function AreaTexto({ rotulo, nome, valor, linhas = 3, ajuda, desativado, className = "" }: {
  rotulo: string; nome: string; valor?: string | null; linhas?: number; ajuda?: string; desativado?: boolean; className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="text-sm font-medium text-slate-700">{rotulo}</span>
      <textarea name={nome} defaultValue={valor ?? ""} rows={linhas} disabled={desativado} className={estiloCampo} />
      {ajuda && <span className="mt-1 block text-xs text-slate-500">{ajuda}</span>}
    </label>
  );
}

export const botao = {
  primario: "inline-flex items-center justify-center gap-2 rounded-xl bg-forte-700 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-forte-900/20 transition hover:bg-forte-600 active:scale-[.98] disabled:opacity-50",
  destaque: "inline-flex items-center justify-center gap-2 rounded-xl bg-lume-400 px-4 py-2 text-sm font-semibold text-forte-900 shadow-sm shadow-lume-600/30 transition hover:bg-lume-300 active:scale-[.98] disabled:opacity-50",
  secundario: "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-areia-50 active:scale-[.98] disabled:opacity-50",
  perigo: "inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50",
  link: "text-sm font-medium text-forte-600 hover:underline",
};

export function Carregando({ texto = "Carregando…" }: { texto?: string }) {
  return <div className="flex flex-1 items-center justify-center p-10 text-sm text-slate-500">{texto}</div>;
}

export function SemPermissao() {
  return <Vazio>Você não tem permissão para ver esta área. Fale com o administrador.</Vazio>;
}

export function TabelaSimples({ cabecalho, linhas }: { cabecalho: string[]; linhas: ReactNode[][] }) {
  return (
    <div className="-mx-6 -mb-6 -mt-4 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-xs font-medium text-slate-500">
          <tr>{cabecalho.map((c, i) => <th key={i} className="border-b border-slate-100 px-6 py-3 font-medium">{c}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {linhas.map((l, i) => <tr key={i} className="transition-colors hover:bg-areia-50">{l.map((c, j) => <td key={j} className="whitespace-nowrap px-6 py-3.5">{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}
