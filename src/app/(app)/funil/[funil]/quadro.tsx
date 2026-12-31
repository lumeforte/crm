"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ORIGENS } from "@/lib/formato";
import { Icone } from "@/components/icone";
import { moverCard, novoCard, registrarAtividade, enviarParaVendas } from "../actions";
import { AoVivo } from "./ao-vivo";

export type EtapaQuadro = {
  id: string;
  nome: string;
  ordem: number;
  tipo: "normal" | "ganho" | "perda";
  dias_alerta: number | null;
  instrucao: string | null;
};

export type CardQuadro = {
  id: string;
  numero: number;
  etapaId: string;
  entrouEm: string;
  valor: number | null;
  situacao: string;
  ultimoContatoEm: string | null;
  agendadoEm: string | null;
  origem: string | null;
  contaLuz: number | null;
  cliente: string;
  telefone: string | null;
  responsavel: string | null;
  responsavelId?: string | null;
};

type Pendente = { card: CardQuadro; etapa: EtapaQuadro };

const CORES_ETAPA = ["bg-sky-500", "bg-violet-500", "bg-lume-500", "bg-orange-500", "bg-teal-500", "bg-fuchsia-500"];

const iniciais = (nome: string) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

const brl = (v: number | null) =>
  (v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const DIA = 86_400_000;

export function Quadro(props: {
  funil: string;
  etapas: EtapaQuadro[];
  cards: CardQuadro[];
  motivos: { id: string; nome: string }[];
  vendedores: { id: string; nome: string }[];
  usuarioId: string;
  podeCriar: boolean;
  somenteLeitura: boolean;
  agora: number;
  supabaseUrl?: string;
  supabaseChave?: string;
}) {
  const { etapas, motivos, vendedores, usuarioId, podeCriar, somenteLeitura, agora, funil } = props;
  const [cards, setCards] = useState(props.cards);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const trilho = useRef<HTMLDivElement>(null);

  // Enquanto arrasta um card, a tela rola sozinha quando o ponteiro chega perto das bordas:
  // para os lados (outras etapas) e para cima/baixo (dentro da coluna e na página).
  useEffect(() => {
    if (!arrastando) return;
    const BORDA = 120, MAX = 22;
    let vx = 0, vy = 0, vPagina = 0;
    let coluna: HTMLElement | null = null;
    let quadro: number | null = null;
    const pagina = trilho.current?.closest<HTMLElement>(".overflow-y-auto") ?? null;
    const forca = (dist: number) => Math.min(MAX, Math.ceil((dist / BORDA) ** 2 * MAX));

    function passo() {
      if (trilho.current && vx) trilho.current.scrollLeft += vx;
      if (coluna && vy) coluna.scrollTop += vy;
      if (pagina && vPagina) pagina.scrollTop += vPagina;
      quadro = vx || vy || vPagina ? requestAnimationFrame(passo) : null;
    }
    function sobre(e: DragEvent) {
      const el = trilho.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      vx = e.clientX < r.left + BORDA ? -forca(r.left + BORDA - e.clientX) : e.clientX > r.right - BORDA ? forca(e.clientX - (r.right - BORDA)) : 0;
      coluna = (e.target as HTMLElement | null)?.closest?.<HTMLElement>("[data-lista]") ?? null;
      vy = 0;
      if (coluna) {
        const c = coluna.getBoundingClientRect();
        vy = e.clientY < c.top + 80 ? -forca(((c.top + 80 - e.clientY) / 80) * BORDA) : e.clientY > c.bottom - 80 ? forca(((e.clientY - (c.bottom - 80)) / 80) * BORDA) : 0;
      }
      const alto = window.innerHeight;
      vPagina = e.clientY < 70 ? -forca(((70 - e.clientY) / 70) * BORDA) : e.clientY > alto - 70 ? forca(((e.clientY - (alto - 70)) / 70) * BORDA) : 0;
      if ((vx || vy || vPagina) && quadro === null) quadro = requestAnimationFrame(passo);
    }
    function fim() { setArrastando(null); }
    document.addEventListener("dragover", sobre);
    document.addEventListener("dragend", fim);
    return () => {
      document.removeEventListener("dragover", sobre);
      document.removeEventListener("dragend", fim);
      if (quadro !== null) cancelAnimationFrame(quadro);
    };
  }, [arrastando]);
  const [pendente, setPendente] = useState<Pendente | null>(null);
  const [novo, setNovo] = useState(false);
  const [busca, setBusca] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [vendedor, setVendedor] = useState("");
  const [salvandoMov, iniciar] = useTransition();

  // mantém a lista em dia quando o servidor manda dados novos
  const [base, setBase] = useState(props.cards);
  if (base !== props.cards) { setBase(props.cards); setCards(props.cards); }

  const equipe = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of cards) if (c.responsavelId) m.set(c.responsavelId, c.responsavel ?? "Sem nome");
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [cards]);

  const visiveis = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return cards.filter((c) =>
      (!vendedor || c.responsavelId === vendedor || c.id.startsWith("novo-")) &&
      (!t || `${c.cliente} ${c.telefone ?? ""} ${c.numero}`.toLowerCase().includes(t)));
  }, [cards, busca, vendedor]);

  function aplicar(card: CardQuadro, etapa: EtapaQuadro, motivo?: string, data?: string) {
    const anterior = cards;
    setCards((cs) => cs.map((c) => (c.id === card.id ? { ...c, etapaId: etapa.id, entrouEm: new Date().toISOString() } : c)));
    iniciar(async () => {
      const r = await moverCard(card.id, etapa.id, motivo, data);
      if (!r.ok) { setCards(anterior); setAviso(r.erro); }
    });
  }

  function soltar(etapa: EtapaQuadro, cardId = arrastando) {
    const card = cards.find((c) => c.id === cardId);
    setArrastando(null);
    if (!card || card.etapaId === etapa.id || somenteLeitura) return;
    // perda e venda fechada pedem informação antes de mover
    if (etapa.tipo === "perda" || etapa.tipo === "ganho") setPendente({ card, etapa });
    else aplicar(card, etapa);
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <AoVivo url={props.supabaseUrl ?? ""} chave={props.supabaseChave ?? ""} pausado={!!arrastando || salvandoMov} />
      <div className="flex flex-wrap items-center gap-3 px-6 pb-5 pt-3 md:px-10">
        <label className="relative w-full max-w-sm">
          <span className="sr-only">Buscar</span>
          <Icone nome="busca" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar cliente, telefone ou nº"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm shadow-sm outline-none focus:border-forte-600 focus:ring-2 focus:ring-forte-100" />
        </label>
        {equipe.length > 1 && (
          <select value={vendedor} onChange={(e) => setVendedor(e.target.value)} aria-label="Filtrar por vendedor"
            className="rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-8 text-sm shadow-sm outline-none focus:border-forte-600 focus:ring-2 focus:ring-forte-100">
            <option value="">Toda a equipe</option>
            {equipe.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select>
        )}
        <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-600 shadow-sm ring-1 ring-black/5">
          {visiveis.length} {visiveis.length === 1 ? "cliente" : "clientes"} · {brl(visiveis.reduce((t, c) => t + (c.valor ?? 0), 0))}
        </span>
        {podeCriar && (
          <button onClick={() => setNovo(true)}
            className="ml-auto inline-flex items-center gap-2 rounded-xl bg-lume-400 px-4 py-2 text-sm font-semibold text-forte-900 shadow-sm shadow-lume-600/30 transition hover:bg-lume-300 active:scale-[.98]">
            <Icone nome="mais" className="h-4 w-4" /> Novo cliente
          </button>
        )}
      </div>

      {info && (
        <div role="status" className="mx-6 mb-4 flex items-center justify-between rounded-xl bg-lume-50 px-4 py-2.5 text-sm text-lume-600 ring-1 ring-lume-100 md:mx-10">
          {info}
          <button onClick={() => setInfo(null)} className="ml-4 font-semibold">Fechar</button>
        </div>
      )}
      {aviso && (
        <div role="alert" className="mx-6 mb-4 flex items-center justify-between rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-800 ring-1 ring-red-100 md:mx-10">
          {aviso}
          <button onClick={() => setAviso(null)} className="ml-4 font-semibold">Fechar</button>
        </div>
      )}

      <div ref={trilho} className={`flex min-h-0 flex-1 gap-5 overflow-x-auto px-6 pb-8 md:px-10 ${arrastando ? "" : "snap-x"}`}>
        {etapas.map((etapa, indice) => {
          const lista = visiveis.filter((c) => c.etapaId === etapa.id);
          const total = lista.reduce((s, c) => s + (c.valor ?? 0), 0);
          const ponto = etapa.tipo === "ganho" ? "bg-emerald-500" : etapa.tipo === "perda" ? "bg-slate-400" : CORES_ETAPA[indice % CORES_ETAPA.length];
          return (
            <section key={etapa.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => soltar(etapa)}
              className={`flex w-[19rem] shrink-0 snap-start flex-col rounded-2xl bg-areia-100/80 ring-1 ring-areia-200/70 transition-colors ${arrastando ? "ring-2 ring-lume-300" : ""}`}>
              <header className="px-4 pb-3 pt-4">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${ponto}`} aria-hidden="true" />
                  <h2 className="flex-1 truncate text-sm font-semibold text-forte-900">{etapa.nome}</h2>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 shadow-sm">{lista.length}</span>
                </div>
                <p className="mt-0.5 pl-4 text-xs font-medium text-slate-500">{brl(total)}</p>
                {etapa.instrucao && <p className="mt-1.5 line-clamp-2 pl-4 text-xs leading-snug text-slate-400" title={etapa.instrucao}>{etapa.instrucao}</p>}
              </header>
              <div data-lista className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 pb-4">
                {lista.map((c) => (
                  <CartaoCliente key={c.id} card={c} etapa={etapa} etapas={etapas} agora={agora} somenteLeitura={somenteLeitura}
                    onArrastar={() => setArrastando(c.id)} onAviso={setAviso}
                    onMover={(destino) => soltar(destino, c.id)} />
                ))}
                {lista.length === 0 && (
                  <p className="rounded-xl border border-dashed border-areia-200 px-3 py-6 text-center text-xs text-slate-400">
                    {somenteLeitura ? "Nenhum cliente" : "Arraste um card para cá"}
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {pendente && pendente.etapa.tipo === "ganho" && funil === "leads" && (
        <DialogoEnviar pendente={pendente} vendedores={vendedores} usuarioId={usuarioId} onCancelar={() => setPendente(null)}
          onConfirmar={(vendedor, agendado) => {
            const { card, etapa } = pendente;
            setPendente(null);
            const anterior = cards;
            setCards((cs) => cs.map((c) => (c.id === card.id ? { ...c, etapaId: etapa.id } : c)));
            iniciar(async () => {
              const r = await enviarParaVendas(card.id, vendedor, agendado);
              if (!r.ok) { setCards(anterior); setAviso(r.erro); }
              else if (r.mensagem) setInfo(r.mensagem);
            });
          }} />
      )}
      {pendente && !(pendente.etapa.tipo === "ganho" && funil === "leads") && (
        <DialogoMover pendente={pendente} motivos={motivos} onCancelar={() => setPendente(null)}
          onConfirmar={(motivo, data) => { aplicar(pendente.card, pendente.etapa, motivo, data); setPendente(null); }} />
      )}
      {novo && <DialogoNovo onFechar={() => setNovo(false)} onSalvar={(form) => {
        // aparece na hora; o servidor confirma em segundo plano
        setNovo(false);
        const temp: CardQuadro = {
          id: `novo-${Date.now()}`, numero: 0, etapaId: etapas[0]?.id ?? "", entrouEm: new Date().toISOString(),
          valor: null, situacao: "aberto", ultimoContatoEm: null, agendadoEm: null,
          origem: String(form.get("origem") ?? "") || null, contaLuz: null,
          cliente: String(form.get("nome") ?? "").trim(), telefone: String(form.get("telefone") ?? "").trim(), responsavel: null,
        };
        setCards((cs) => [temp, ...cs]);
        iniciar(async () => {
          const r = await novoCard(funil, form);
          if (!r.ok) { setCards((cs) => cs.filter((c) => c.id !== temp.id)); setAviso(`Não foi possível salvar ${temp.cliente}: ${r.erro}`); }
        });
      }} />}
    </main>
  );
}

function CartaoCliente({ card, etapa, etapas, agora, somenteLeitura, onArrastar, onAviso, onMover }: {
  card: CardQuadro; etapa: EtapaQuadro; etapas: EtapaQuadro[]; agora: number; somenteLeitura: boolean;
  onArrastar: () => void; onAviso: (m: string) => void; onMover: (e: EtapaQuadro) => void;
}) {
  const [, iniciar] = useTransition();
  const referencia = Date.parse(card.ultimoContatoEm ?? card.entrouEm);
  const diasSemContato = Math.floor((agora - referencia) / DIA);
  const diasNaEtapa = Math.floor((agora - Date.parse(card.entrouEm)) / DIA);
  const atrasado = etapa.dias_alerta != null && diasSemContato >= etapa.dias_alerta;
  const fone = card.telefone?.replace(/\D/g, "");
  const foneBR = fone && fone.length <= 11 ? `55${fone}` : fone;

  function contato(tipo: "ligacao" | "whatsapp") {
    iniciar(async () => {
      const r = await registrarAtividade(card.id, tipo);
      if (!r.ok) onAviso(r.erro);
    });
  }

  const salvando = card.id.startsWith("novo-");
  const quando = card.agendadoEm
    ? new Date(card.agendadoEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <article draggable={!somenteLeitura && !salvando} onDragStart={onArrastar}
      className={`group entrar relative rounded-xl bg-white p-3.5 shadow-[0_1px_2px_rgb(16_32_31/0.06)] ring-1 transition hover:-translate-y-px hover:shadow-md ${
        salvando ? "pointer-events-none opacity-70 ring-lume-300" : atrasado ? "ring-rose-200" : "ring-black/[0.06]"} ${somenteLeitura ? "" : "cursor-grab active:cursor-grabbing"}`}>
      {atrasado && <span className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-rose-400" aria-hidden="true" />}
      <div className="flex items-start gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forte-50 text-[11px] font-bold text-forte-700" aria-hidden="true">
          {iniciais(card.cliente)}
        </span>
        <div className="min-w-0 flex-1">
          {salvando ? (
            <p className="truncate text-sm font-semibold text-forte-900">{card.cliente}</p>
          ) : (
            <Link href={`/cards/${card.id}`} draggable={false} className="block truncate text-sm font-semibold text-forte-900 hover:text-forte-600">
              {card.cliente}
            </Link>
          )}
          <p className="truncate text-xs text-slate-500">
            {salvando ? "Salvando…" : <>#{card.numero} · {card.responsavel ?? "Sem responsável"}</>}
          </p>
        </div>
        {card.valor ? <span className="shrink-0 text-sm font-semibold text-forte-700">{brl(card.valor)}</span> : null}
      </div>

      {!salvando && (
        <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-medium">
          {etapa.dias_alerta != null && (
            <span className={`rounded-md px-1.5 py-0.5 ${atrasado ? "bg-rose-50 text-rose-700" : card.ultimoContatoEm && diasSemContato === 0 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
              {card.ultimoContatoEm
                ? (diasSemContato === 0 ? "contato hoje" : `${diasSemContato}d sem contato`)
                : (diasSemContato === 0 ? "1º contato pendente" : `${diasSemContato}d sem 1º contato`)}
            </span>
          )}
          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-600">{diasNaEtapa}d na etapa</span>
          {quando && <span className="rounded-md bg-lume-50 px-1.5 py-0.5 text-lume-600">📅 {quando}</span>}
        </div>
      )}

      {!somenteLeitura && !salvando && (
        <div className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-2.5">
          {foneBR && (
            <>
              <a href={`tel:+${foneBR}`} onClick={() => contato("ligacao")} title="Ligar" aria-label={`Ligar para ${card.cliente}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-forte-700 transition hover:bg-forte-50">
                <Icone nome="telefone" className="h-4 w-4" />
              </a>
              <a href={`https://wa.me/${foneBR}`} target="_blank" rel="noopener noreferrer" onClick={() => contato("whatsapp")} title="WhatsApp" aria-label={`WhatsApp de ${card.cliente}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-emerald-600 transition hover:bg-emerald-50">
                <Icone nome="conversa" className="h-4 w-4" />
              </a>
            </>
          )}
          <select value="" aria-label="Mover para outra etapa"
            onChange={(e) => { const d = etapas.find((x) => x.id === e.target.value); if (d) onMover(d); }}
            className="ml-auto min-w-0 max-w-[60%] cursor-pointer rounded-lg border-0 bg-slate-50 py-1.5 pl-2 pr-6 text-xs font-medium text-slate-600 outline-none ring-1 ring-slate-200 hover:bg-slate-100 focus:ring-forte-600">
            <option value="">Mover para…</option>
            {etapas.filter((x) => x.id !== etapa.id).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
        </div>
      )}
    </article>
  );
}

function Dialogo({ titulo, children, onFechar }: { titulo: string; children: React.ReactNode; onFechar: () => void }) {
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-forte-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onFechar}>
      <div role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}
        className="entrar w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
        <h2 className="mb-4 text-lg font-semibold text-forte-900">{titulo}</h2>
        {children}
      </div>
    </div>
  );
}

function DialogoMover({ pendente, motivos, onCancelar, onConfirmar }: {
  pendente: Pendente; motivos: { id: string; nome: string }[];
  onCancelar: () => void; onConfirmar: (motivo?: string, data?: string) => void;
}) {
  const perda = pendente.etapa.tipo === "perda";
  const hoje = new Date().toISOString().slice(0, 10);
  const [motivo, setMotivo] = useState("");
  const [data, setData] = useState(hoje);

  return (
    <Dialogo titulo={perda ? `Por que perdemos ${pendente.card.cliente}?` : `Venda fechada: ${pendente.card.cliente}`} onFechar={onCancelar}>
      {perda ? (
        <div className="grid gap-2">
          {motivos.map((m) => (
            <button key={m.id} onClick={() => setMotivo(m.id)}
              className={`rounded-lg border px-3 py-2 text-left text-sm ${motivo === m.id ? "border-forte-600 bg-forte-50 font-medium" : "border-slate-200 hover:bg-slate-50"}`}>
              {m.nome}
            </button>
          ))}
        </div>
      ) : (
        <label className="block">
          <span className="text-sm text-slate-700">Data em que o cliente fechou (conta nos relatórios e metas desse mês)</span>
          <input type="date" value={data} max={hoje} onChange={(e) => setData(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onCancelar} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancelar</button>
        <button disabled={perda ? !motivo : !data} onClick={() => (perda ? onConfirmar(motivo) : onConfirmar(undefined, data))}
          className="rounded-xl bg-forte-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-forte-600 disabled:opacity-50">
          Confirmar
        </button>
      </div>
    </Dialogo>
  );
}


function DialogoEnviar({ pendente, vendedores, usuarioId, onCancelar, onConfirmar }: {
  pendente: Pendente; vendedores: { id: string; nome: string }[]; usuarioId: string;
  onCancelar: () => void; onConfirmar: (vendedor: string, agendado?: string) => void;
}) {
  const [vendedor, setVendedor] = useState(vendedores.some((v) => v.id === usuarioId) ? usuarioId : vendedores[0]?.id ?? "");
  const [agendado, setAgendado] = useState("");
  return (
    <Dialogo titulo={`Enviar ${pendente.card.cliente} para vendas`} onFechar={onCancelar}>
      {vendedores.length === 0 ? (
        <p className="text-sm text-slate-600">Não há vendedores ativos. Cadastre alguém com papel Vendedor ou Gestor em Equipe.</p>
      ) : (
        <div className="space-y-3">
          <label className="block">
            <span className="text-sm text-slate-700">Quem vai atender</span>
            <select value={vendedor} onChange={(e) => setVendedor(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">
              {vendedores.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-sm text-slate-700">Visita ou reunião marcada (opcional)</span>
            <input type="datetime-local" value={agendado} onChange={(e) => setAgendado(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <p className="text-xs text-slate-500">O cliente entra na primeira etapa do funil de Vendas, com esse vendedor como responsável.</p>
        </div>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onCancelar} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancelar</button>
        <button disabled={!vendedor} onClick={() => onConfirmar(vendedor, agendado || undefined)}
          className="rounded-xl bg-forte-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-forte-600 disabled:opacity-50">Enviar para vendas</button>
      </div>
    </Dialogo>
  );
}

function DialogoNovo({ onFechar, onSalvar }: { onFechar: () => void; onSalvar: (form: FormData) => void }) {
  return (
    <Dialogo titulo="Novo cliente" onFechar={onFechar}>
      <form action={onSalvar} className="space-y-3">
        <Campo nome="nome" rotulo="Nome" obrigatorio />
        <Campo nome="telefone" rotulo="Telefone / WhatsApp" tipo="tel" obrigatorio />
        <label className="block">
          <span className="text-sm text-slate-700">Origem</span>
          <select name="origem" className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">
            <option value="">Selecione</option>
            {ORIGENS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </label>
        <Campo nome="conta_luz" rotulo="Conta de luz média (R$/mês)" tipo="text" />
        <p className="text-xs text-slate-500">CPF e endereço completo só quando chegar a proposta (LGPD: pedir só o necessário).</p>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onFechar} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancelar</button>
          <button className="rounded-xl bg-forte-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-forte-600">Salvar</button>
        </div>
      </form>
    </Dialogo>
  );
}

function Campo({ nome, rotulo, tipo = "text", obrigatorio }: { nome: string; rotulo: string; tipo?: string; obrigatorio?: boolean }) {
  return (
    <label className="block">
      <span className="text-sm text-slate-700">{rotulo}</span>
      <input name={nome} type={tipo} required={obrigatorio}
        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-forte-600 focus:ring-2 focus:ring-forte-100" />
    </label>
  );
}
