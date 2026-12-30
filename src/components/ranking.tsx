import { brl } from "@/lib/formato";

export type LinhaRanking = {
  perfil_id: string; nome: string; vendas: number; total: number | string | null; ultima_venda: string | null; eu: boolean;
};

const MEDALHAS = ["bg-lume-400 text-forte-900", "bg-slate-300 text-slate-800", "bg-orange-300 text-orange-900"];

/** Ranking de vendas do período. Valores dos colegas só aparecem para quem pode ver relatórios. */
export function Ranking({ linhas, meta, limite, agora }: { linhas: LinhaRanking[]; meta?: number; limite?: number; agora?: number }) {
  const lista = limite ? linhas.slice(0, limite) : linhas;
  const maior = Math.max(1, ...linhas.map((l) => Number(l.total ?? 0)), meta ?? 0);
  const meuIndice = linhas.findIndex((l) => l.eu);
  const mostrarEu = limite && meuIndice >= limite;

  const item = (l: LinhaRanking, i: number) => {
    const total = l.total == null ? null : Number(l.total);
    const semVender = agora && l.ultima_venda ? Math.floor((agora - Date.parse(l.ultima_venda)) / 86_400_000) : null;
    return (
      <li key={l.perfil_id} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${l.eu ? "bg-lume-50 ring-1 ring-lume-100" : ""}`}>
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${l.vendas > 0 && i < 3 ? MEDALHAS[i] : "bg-areia-100 text-slate-500"}`}>
          {i + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="truncate text-sm font-medium text-forte-900">{l.nome}{l.eu && <span className="text-slate-500"> (você)</span>}</p>
            <p className="shrink-0 text-sm font-semibold text-forte-900">{total == null ? `${l.vendas} ${l.vendas === 1 ? "venda" : "vendas"}` : brl(total)}</p>
          </div>
          {total != null ? (
            <div className="mt-1.5 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-areia-100">
                <div className="h-full rounded-full bg-gradient-to-r from-forte-600 to-lume-400" style={{ width: `${Math.round((total / maior) * 100)}%` }} />
              </div>
              <span className="w-24 shrink-0 text-right text-xs text-slate-500">
                {l.vendas} {l.vendas === 1 ? "venda" : "vendas"}{meta ? ` · ${Math.round((total / meta) * 100)}%` : ""}
              </span>
            </div>
          ) : null}
          {semVender != null && semVender > 30 && <p className="mt-0.5 text-xs text-rose-600">{semVender} dias sem vender</p>}
          {agora && !l.ultima_venda && <p className="mt-0.5 text-xs text-slate-400">ainda sem vendas</p>}
        </div>
      </li>
    );
  };

  return (
    <ol className="space-y-1">
      {lista.map(item)}
      {mostrarEu && (
        <>
          <li className="px-3 text-center text-xs text-slate-400">⋯</li>
          {item(linhas[meuIndice], meuIndice)}
        </>
      )}
    </ol>
  );
}
