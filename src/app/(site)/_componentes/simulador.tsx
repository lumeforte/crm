"use client";

import { useEffect, useRef, useState } from "react";
import { brl, num, simular, type TipoImovel } from "@/lib/simulacao";

/** Evento que leva a simulação para o formulário de contato. */
export const EVENTO_SIMULACAO = "lume:simulacao";
export type DetalheSimulacao = { conta: number; tipo: TipoImovel };
export function levarParaContato(d: DetalheSimulacao) {
  window.dispatchEvent(new CustomEvent<DetalheSimulacao>(EVENTO_SIMULACAO, { detail: d }));
  document.getElementById("contato")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Número que desliza suavemente até o novo valor. */
function Animado({ valor, formato }: { valor: number; formato: (v: number) => string }) {
  const [mostrado, setMostrado] = useState(valor);
  const atual = useRef(valor);
  useEffect(() => {
    const de = atual.current;
    const inicio = performance.now();
    let id = 0;
    const passo = (t: number) => {
      const k = Math.min(1, (t - inicio) / 450);
      const v = de + (valor - de) * (1 - Math.pow(1 - k, 3));
      atual.current = v;
      setMostrado(v);
      if (k < 1) id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
  }, [valor]);
  return <>{formato(mostrado)}</>;
}

const TIPOS: { id: TipoImovel; rotulo: string; max: number }[] = [
  { id: "residencial", rotulo: "Casa", max: 3000 },
  { id: "comercial", rotulo: "Comércio", max: 15000 },
  { id: "rural", rotulo: "Rural", max: 20000 },
  { id: "industrial", rotulo: "Indústria", max: 60000 },
];

function Regua({ conta, setConta, max }: { conta: number; setConta: (v: number) => void; max: number }) {
  const p = Math.min(100, ((conta - 100) / (max - 100)) * 100);
  return (
    <input
      type="range" min={100} max={max} step={max > 5000 ? 100 : 10} value={Math.min(conta, max)}
      onChange={(e) => setConta(Number(e.target.value))}
      aria-label="Valor médio da conta de luz"
      className="regua w-full"
      style={{ "--p": `${p}%` } as React.CSSProperties}
    />
  );
}

/** Versão curta para o topo da página. */
export function SimuladorCompacto() {
  const [conta, setConta] = useState(450);
  const s = simular(conta);
  return (
    <div className="vidro relative w-full max-w-md rounded-3xl p-6 sm:p-7">
      <div className="absolute -top-3 left-6 rounded-full bg-lume-400 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-forte-950 shadow-lg shadow-lume-500/30">
        Simulação em 5 segundos
      </div>
      <label className="block text-sm text-forte-100/80">Quanto você paga de luz por mês?</label>
      <div className="mt-1 font-display text-4xl font-bold tracking-tight text-white">
        <Animado valor={conta} formato={(v) => brl(v)} />
      </div>
      <div className="mt-4"><Regua conta={conta} setConta={setConta} max={3000} /></div>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
          <div className="text-xs text-forte-100/70">Economia por ano</div>
          <div className="mt-1 font-display text-2xl font-bold text-lume-300"><Animado valor={s.economiaAno} formato={(v) => brl(v)} /></div>
        </div>
        <div className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
          <div className="text-xs text-forte-100/70">Sua conta cai para</div>
          <div className="mt-1 font-display text-2xl font-bold text-white"><Animado valor={s.contaDepois} formato={(v) => brl(v)} /></div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => document.getElementById("simulador")?.scrollIntoView({ behavior: "smooth" })}
        className="botao-brilho mt-5 w-full rounded-2xl bg-lume-400 px-5 py-3.5 font-semibold text-forte-950 transition hover:bg-lume-300"
      >
        Ver simulação completa →
      </button>
      <p className="mt-3 text-center text-[11px] text-forte-100/50">Estimativa. O valor final sai da visita técnica.</p>
    </div>
  );
}

/** Simulador completo da seção "Simule". */
export function Simulador() {
  const [tipo, setTipo] = useState<TipoImovel>("residencial");
  const [conta, setConta] = useState(600);
  const max = TIPOS.find((t) => t.id === tipo)!.max;
  const s = simular(conta);
  const alturaDepois = conta > 0 ? Math.max(6, (s.contaDepois / conta) * 100) : 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
      {/* entrada */}
      <div className="rounded-3xl bg-white p-6 shadow-[0_30px_80px_-30px_rgb(6_32_63/0.35)] ring-1 ring-forte-900/5 sm:p-8">
        <div className="text-sm font-semibold text-forte-900">Tipo de imóvel</div>
        <div className="mt-3 grid grid-cols-4 gap-1 rounded-2xl bg-areia-100 p-1">
          {TIPOS.map((t) => (
            <button
              key={t.id} type="button"
              onClick={() => { setTipo(t.id); setConta((c) => Math.min(c, t.max)); }}
              className={`rounded-xl px-2 py-2.5 text-sm font-medium transition ${tipo === t.id ? "bg-forte-900 text-white shadow-md" : "text-forte-900/70 hover:text-forte-900"}`}
            >
              {t.rotulo}
            </button>
          ))}
        </div>

        <div className="mt-8 flex items-end justify-between gap-4">
          <label htmlFor="conta-sim" className="text-sm font-semibold text-forte-900">Conta de luz média por mês</label>
          <div className="flex items-center rounded-xl bg-areia-100 px-3 py-1.5 ring-1 ring-transparent focus-within:ring-lume-400">
            <span className="text-sm text-slate-500">R$</span>
            <input
              id="conta-sim" inputMode="numeric" value={conta ? String(Math.round(conta)) : ""}
              onChange={(e) => setConta(Math.min(999999, Number(e.target.value.replace(/\D/g, "")) || 0))}
              className="w-24 bg-transparent px-1.5 text-right font-display text-lg font-bold text-forte-900 outline-none"
            />
          </div>
        </div>
        <div className="mt-4"><Regua conta={conta} setConta={setConta} max={max} /></div>
        <div className="mt-2 flex justify-between text-xs text-slate-400"><span>R$ 100</span><span>{brl(max)}+</span></div>

        {/* antes x depois */}
        <div className="mt-8 flex items-end gap-6">
          <div className="flex h-44 flex-1 items-end gap-4 rounded-2xl bg-areia-50 p-4 ring-1 ring-forte-900/5">
            <div className="flex h-full flex-1 flex-col items-center justify-end gap-2">
              <div className="w-full rounded-xl bg-gradient-to-t from-slate-400 to-slate-300 transition-all duration-500" style={{ height: conta > 0 ? "100%" : "0%" }} />
              <span className="text-xs font-medium text-slate-500">Hoje</span>
            </div>
            <div className="flex h-full flex-1 flex-col items-center justify-end gap-2">
              <div className="barra-solar w-full rounded-xl transition-all duration-500" style={{ height: `${alturaDepois}%` }} />
              <span className="text-xs font-medium text-lume-600">Com solar</span>
            </div>
          </div>
          <div className="w-32 shrink-0 text-right">
            <div className="text-xs text-slate-500">Redução estimada</div>
            <div className="font-display text-5xl font-bold tracking-tight text-forte-900">
              <Animado valor={s.percentual * 100} formato={(v) => `${Math.round(v)}%`} />
            </div>
          </div>
        </div>
      </div>

      {/* resultado */}
      <div data-brilho className="brilho relative overflow-hidden rounded-3xl bg-forte-950 p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-lume-500/25 blur-3xl" />
        <div className="relative">
          <div className="text-sm text-forte-100/70">Você deixa de pagar por ano</div>
          <div className="mt-1 font-display text-5xl font-bold tracking-tight text-lume-300 sm:text-6xl">
            <Animado valor={s.economiaAno} formato={(v) => brl(v)} />
          </div>
          <div className="mt-1 text-sm text-forte-100/70">
            ≈ <Animado valor={s.economia25} formato={(v) => brl(v)} /> em 25 anos, sem contar os reajustes da tarifa
          </div>

          <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/10">
            {[
              ["Sistema", <><Animado key="k" valor={s.kwp} formato={(v) => num(v, 2)} /> kWp</>],
              ["Painéis", <><Animado key="p" valor={s.placas} formato={(v) => num(Math.round(v))} /> placas</>],
              ["Área no telhado", <>≈ <Animado key="a" valor={s.area} formato={(v) => num(Math.round(v))} /> m²</>],
              ["Geração", <>≈ <Animado key="g" valor={s.geracaoMes} formato={(v) => num(Math.round(v))} /> kWh/mês</>],
              ["Investimento", <span key="i" className="text-base"><Animado valor={s.investimentoMin} formato={(v) => brl(Math.round(v / 100) * 100)} /> a <Animado valor={s.investimentoMax} formato={(v) => brl(Math.round(v / 100) * 100)} /></span>],
              ["Retorno", <>≈ <Animado key="r" valor={s.retornoAnos} formato={(v) => num(v, 1)} /> anos</>],
            ].map(([k, v], i) => (
              <div key={i} className="bg-forte-950/90 p-4">
                <dt className="text-xs text-forte-100/60">{k}</dt>
                <dd className="mt-1 font-display text-lg font-semibold">{v}</dd>
              </div>
            ))}
          </dl>

          <button
            type="button" onClick={() => levarParaContato({ conta, tipo })}
            className="botao-brilho mt-8 w-full rounded-2xl bg-lume-400 px-5 py-4 text-base font-semibold text-forte-950 transition hover:bg-lume-300"
          >
            Quero minha proposta com esses números
          </button>
          <p className="mt-3 text-xs leading-relaxed text-forte-100/50">
            Estimativa com tarifa média de R$ 0,95/kWh e o sol da região de Catalão. Taxa mínima e uso da rede continuam na conta.
            O valor exato sai da visita técnica.
          </p>
        </div>
      </div>
    </div>
  );
}
