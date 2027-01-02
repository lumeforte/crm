"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { Icone } from "@/components/icone";
import { AoVivo } from "@/components/ao-vivo";
import { useRolarAoArrastar } from "@/components/rolar-ao-arrastar";
import { botao } from "@/components/ui";
import { ETAPAS_COMPRA, ORDEM_COMPRA, ROTULO_COMPRA, type StatusCompra } from "@/lib/compras";
import { moverPedido } from "./actions";
import { CamposEtapa, precisaFormulario, type Fornecedor } from "./campos-etapa";

export type PedidoQuadro = {
  id: string;
  status: StatusCompra;
  statusEm: string;
  cardId: string;
  numero: number;
  cliente: string;
  unidade: string | null;
  kwp: number | null;
  fornecedor: string | null;
  valor: number | null;
  fechadoEm: string | null;
  previsao: string | null;
  recebidoEm: string | null;
  valores: Record<string, string | number | null>;
};

const DIA = 86_400_000;
const brl = (v: number | null) => (v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const dataCurta = (v: string | null) => (v ? new Date(`${v.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "—");

export function QuadroCompras({ pedidos, fornecedores, agora, somenteLeitura, supabaseUrl, supabaseChave }: {
  pedidos: PedidoQuadro[]; fornecedores: Fornecedor[]; agora: number; somenteLeitura: boolean; supabaseUrl: string; supabaseChave: string;
}) {
  const [lista, setLista] = useState(pedidos);
  const [base, setBase] = useState(pedidos);
  if (base !== pedidos) { setBase(pedidos); setLista(pedidos); }
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [pendente, setPendente] = useState<{ pedido: PedidoQuadro; destino: StatusCompra } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [salvando, iniciar] = useTransition();
  const trilho = useRef<HTMLDivElement>(null);
  useRolarAoArrastar(trilho, !!arrastando, setArrastando);

  const visiveis = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return t ? lista.filter((p) => `${p.cliente} ${p.numero} ${p.fornecedor ?? ""}`.toLowerCase().includes(t)) : lista;
  }, [lista, busca]);

  function aplicar(pedido: PedidoQuadro, destino: StatusCompra, form?: FormData) {
    const anterior = lista;
    setLista((ls) => ls.map((p) => (p.id === pedido.id ? { ...p, status: destino, statusEm: new Date().toISOString() } : p)));
    iniciar(async () => {
      const r = await moverPedido(pedido.id, destino, form ?? null);
      if (!r.ok) { setLista(anterior); setAviso(`${pedido.cliente}: ${r.erro}`); }
    });
  }

  function soltar(destino: StatusCompra, id = arrastando) {
    setArrastando(null);
    const pedido = lista.find((p) => p.id === id);
    if (!pedido || pedido.status === destino || somenteLeitura) return;
    const avancando = ORDEM_COMPRA.indexOf(destino) > ORDEM_COMPRA.indexOf(pedido.status);
    if (avancando && precisaFormulario(destino, pedido.valores)) setPendente({ pedido, destino });
    else aplicar(pedido, destino);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <AoVivo url={supabaseUrl} chave={supabaseChave} pausado={!!arrastando || salvando || !!pendente} tabelas={TABELAS} />
      <div className="flex flex-wrap items-center gap-3 px-6 pb-5 md:px-10">
        <label className="relative w-full max-w-sm">
          <span className="sr-only">Buscar</span>
          <Icone nome="busca" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar cliente, nº ou distribuidora"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm shadow-sm outline-none focus:border-forte-600 focus:ring-2 focus:ring-forte-100" />
        </label>
        <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-600 shadow-sm ring-1 ring-black/5">
          {visiveis.length} {visiveis.length === 1 ? "kit" : "kits"}
        </span>
      </div>

      {aviso && (
        <div role="alert" className="mx-6 mb-4 flex items-center justify-between rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-800 ring-1 ring-red-100 md:mx-10">
          {aviso}
          <button onClick={() => setAviso(null)} className="ml-4 font-semibold">Fechar</button>
        </div>
      )}

      <div ref={trilho} className={`flex min-h-[32rem] flex-1 gap-5 overflow-x-auto px-6 pb-8 md:px-10 ${arrastando ? "" : "snap-x"}`}>
        {ETAPAS_COMPRA.map((etapa) => {
          const doStatus = visiveis.filter((p) => p.status === etapa.id);
          const total = doStatus.reduce((s, p) => s + (p.valor ?? 0), 0);
          return (
            <section key={etapa.id} onDragOver={(e) => e.preventDefault()} onDrop={() => soltar(etapa.id)}
              className={`flex w-[18rem] shrink-0 snap-start flex-col rounded-2xl bg-areia-100/80 ring-1 ring-areia-200/70 transition-colors ${arrastando ? "ring-2 ring-lume-300" : ""}`}>
              <header className="px-4 pb-3 pt-4">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${etapa.cor}`} aria-hidden="true" />
                  <h2 className="flex-1 truncate text-sm font-semibold text-forte-900">{etapa.nome}</h2>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 shadow-sm">{doStatus.length}</span>
                </div>
                {total > 0 && <p className="mt-0.5 pl-4 text-xs font-medium text-slate-500">{brl(total)}</p>}
                <p className="mt-1.5 line-clamp-2 pl-4 text-xs leading-snug text-slate-400" title={etapa.dica}>{etapa.dica}</p>
              </header>
              <div data-lista className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 pb-4">
                {doStatus.map((p) => (
                  <CartaoKit key={p.id} pedido={p} agora={agora} somenteLeitura={somenteLeitura}
                    onArrastar={() => setArrastando(p.id)} onMover={(d) => soltar(d, p.id)} />
                ))}
                {doStatus.length === 0 && (
                  <p className="rounded-xl border border-dashed border-areia-200 px-3 py-6 text-center text-xs text-slate-400">
                    {etapa.id === "a_comprar" ? "Nenhuma venda esperando compra" : somenteLeitura ? "Nenhum kit" : "Arraste um kit para cá"}
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {pendente && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-forte-950/40 p-4 backdrop-blur-[2px] sm:items-center" role="dialog" aria-modal="true"
          onClick={(e) => { if (e.target === e.currentTarget) setPendente(null); }}>
          <form className="cartao w-full max-w-lg space-y-5 p-6"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const { pedido, destino } = pendente;
              setPendente(null);
              aplicar(pedido, destino, form);
            }}>
            <div>
              <h2 className="text-lg font-semibold text-forte-900">{pendente.pedido.cliente} → {ROTULO_COMPRA[pendente.destino]}</h2>
              <p className="mt-1 text-sm text-slate-500">Preencha o que esta etapa pede. Dá para corrigir depois na ficha do kit.</p>
            </div>
            <CamposEtapa destino={pendente.destino} valores={pendente.pedido.valores} fornecedores={fornecedores} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPendente(null)} className={botao.secundario}>Cancelar</button>
              <button type="submit" className={botao.primario}>Salvar e mover</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

const TABELAS = ["pedidos_kit"];

function CartaoKit({ pedido, agora, somenteLeitura, onArrastar, onMover }: {
  pedido: PedidoQuadro; agora: number; somenteLeitura: boolean; onArrastar: () => void; onMover: (d: StatusCompra) => void;
}) {
  const naFila = pedido.status === "a_comprar" || pedido.status === "cotando";
  const desde = naFila && pedido.fechadoEm ? Date.parse(`${pedido.fechadoEm}T12:00:00`) : Date.parse(pedido.statusEm);
  const dias = Math.max(0, Math.floor((agora - desde) / DIA));
  const alerta = naFila ? (dias >= 7 ? "critico" : dias >= 3 ? "parado" : null) : dias >= 10 && pedido.status !== "recebido" ? "parado" : null;
  const atrasado = pedido.status === "em_transito" && pedido.previsao && Date.parse(`${pedido.previsao}T23:59:59`) < agora;
  const i = ORDEM_COMPRA.indexOf(pedido.status);
  const proxima = ORDEM_COMPRA[i + 1];

  return (
    <article draggable={!somenteLeitura} onDragStart={onArrastar}
      className={`group rounded-xl bg-white p-3.5 shadow-sm ring-1 transition hover:shadow-md ${
        alerta === "critico" ? "ring-rose-200" : alerta === "parado" ? "ring-amber-200" : "ring-black/5"} ${somenteLeitura ? "" : "cursor-grab active:cursor-grabbing"}`}>
      <div className="flex items-start justify-between gap-2">
        <Link href={`/compras/kit/${pedido.id}`} className="min-w-0 font-semibold leading-tight text-forte-900 hover:underline">
          {pedido.cliente}
        </Link>
        <span className="shrink-0 text-xs text-slate-400">#{pedido.numero}</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {[pedido.kwp ? `${pedido.kwp.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kWp` : null, pedido.unidade].filter(Boolean).join(" · ") || "Sistema a definir"}
      </p>
      {(pedido.fornecedor || pedido.valor) && (
        <p className="mt-2 flex items-center justify-between gap-2 text-xs">
          <span className="truncate text-slate-600">{pedido.fornecedor ?? "—"}</span>
          {pedido.valor ? <span className="shrink-0 font-semibold text-forte-900">{brl(pedido.valor)}</span> : null}
        </p>
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
        {pedido.status === "recebido" ? (
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">Entregue {dataCurta(pedido.recebidoEm)}</span>
        ) : (
          <span className={`rounded-full px-2 py-0.5 ${alerta === "critico" ? "bg-rose-50 text-rose-700" : alerta === "parado" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>
            {dias === 0 ? (naFila ? "vendido hoje" : "hoje nesta etapa") : naFila ? `${dias} ${dias === 1 ? "dia" : "dias"} na fila` : `${dias} ${dias === 1 ? "dia" : "dias"} nesta etapa`}
          </span>
        )}
        {pedido.status === "em_transito" && pedido.previsao && (
          <span className={`rounded-full px-2 py-0.5 ${atrasado ? "bg-rose-50 text-rose-700" : "bg-fuchsia-50 text-fuchsia-700"}`}>
            {atrasado ? "atrasado · " : "chega "}{dataCurta(pedido.previsao)}
          </span>
        )}
      </div>
      {!somenteLeitura && proxima && (
        <button type="button" onClick={() => onMover(proxima)}
          className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 py-1.5 text-xs font-medium text-slate-600 opacity-100 transition hover:bg-areia-50 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100">
          {ROTULO_COMPRA[proxima]} <Icone nome="seta" className="h-3.5 w-3.5" />
        </button>
      )}
    </article>
  );
}
