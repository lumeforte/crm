import Link from "next/link";
import type { ReactNode } from "react";

/** Peças visuais comuns: cabeçalho de página, cartões, campos e botões. */

export function Cabecalho({ titulo, subtitulo, acoes, voltar }: { titulo: ReactNode; subtitulo?: ReactNode; acoes?: ReactNode; voltar?: string }) {
  return (
    <header className="flex flex-wrap items-end gap-4 border-b border-slate-200 bg-white px-6 py-5 print:hidden">
      <div className="min-w-0 flex-1">
        {voltar && (
          <Link href={voltar} className="mb-1 inline-block text-sm text-forte-600 hover:underline">← Voltar</Link>
        )}
        <h1 className="truncate text-xl font-semibold text-forte-900">{titulo}</h1>
        {subtitulo && <p className="mt-0.5 text-sm text-slate-500">{subtitulo}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </header>
  );
}

export function Conteudo({ children, largo = false }: { children: ReactNode; largo?: boolean }) {
  return <main className={`mx-auto w-full ${largo ? "max-w-7xl" : "max-w-5xl"} flex-1 space-y-6 p-6 print:p-0`}>{children}</main>;
}

export function Cartao({ titulo, acoes, children, className = "" }: { titulo?: ReactNode; acoes?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>
      {(titulo || acoes) && (
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          {titulo && <h2 className="font-semibold text-forte-900">{titulo}</h2>}
          {acoes}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">{children}</p>;
}

export function Selo({ cor, children }: { cor: string; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cor}`}>{children}</span>;
}

export function Indicador({ rotulo, valor, detalhe }: { rotulo: string; valor: ReactNode; detalhe?: ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{rotulo}</p>
      <p className="mt-1 text-2xl font-semibold text-forte-900">{valor}</p>
      {detalhe && <p className="mt-0.5 text-xs text-slate-500">{detalhe}</p>}
    </div>
  );
}

export const estiloCampo =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-forte-600 focus:ring-2 focus:ring-forte-100 disabled:bg-slate-50 disabled:text-slate-500";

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
  primario: "inline-flex items-center justify-center gap-2 rounded-lg bg-forte-700 px-4 py-2 text-sm font-semibold text-white hover:bg-forte-600 disabled:opacity-50",
  destaque: "inline-flex items-center justify-center gap-2 rounded-lg bg-lume-400 px-4 py-2 text-sm font-semibold text-forte-900 hover:bg-lume-500 disabled:opacity-50",
  secundario: "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50",
  perigo: "inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50",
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
    <div className="-mx-5 -my-5 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>{cabecalho.map((c, i) => <th key={i} className="px-5 py-2.5 font-medium">{c}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {linhas.map((l, i) => <tr key={i} className="hover:bg-slate-50">{l.map((c, j) => <td key={j} className="whitespace-nowrap px-5 py-3">{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}
