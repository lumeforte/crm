"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { enviarContato } from "../actions";
import { CIDADES, EMPRESA } from "../dados";
import { EVENTO_SIMULACAO, type DetalheSimulacao } from "./simulador";

function mascaraFone(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

const campo =
  "w-full rounded-2xl border-0 bg-white/[0.06] px-4 py-3.5 text-white placeholder:text-forte-100/40 ring-1 ring-white/10 outline-none transition focus:bg-white/10 focus:ring-2 focus:ring-lume-400";

export function FormularioContato() {
  const [estado, enviar, enviando] = useActionState(enviarContato, null);
  const [fone, setFone] = useState("");
  const [conta, setConta] = useState("");
  const [tipo, setTipo] = useState("residencial");
  const [destaque, setDestaque] = useState(false);
  const inicio = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inicio.current) inicio.current.value = String(Date.now());
    const ouvir = (e: Event) => {
      const d = (e as CustomEvent<DetalheSimulacao>).detail;
      setConta(String(Math.round(d.conta)));
      setTipo(d.tipo);
      setDestaque(true);
      setTimeout(() => setDestaque(false), 1600);
    };
    addEventListener(EVENTO_SIMULACAO, ouvir);
    return () => removeEventListener(EVENTO_SIMULACAO, ouvir);
  }, []);

  if (estado?.ok) {
    return (
      <div className="sucesso flex min-h-[26rem] flex-col items-center justify-center rounded-3xl bg-white/[0.04] p-8 text-center ring-1 ring-white/10">
        <svg viewBox="0 0 52 52" className="h-20 w-20 text-lume-400" aria-hidden>
          <circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" strokeWidth="3" className="sucesso-circulo" />
          <path d="M15 27l7 7 15-16" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="sucesso-check" />
        </svg>
        <h3 className="mt-6 font-display text-2xl font-bold text-white">Recebemos seu contato!</h3>
        <p className="mt-2 max-w-sm text-forte-100/70">
          Um consultor da {EMPRESA.nome} vai chamar você no WhatsApp em breve, em horário comercial, com a sua simulação.
        </p>
      </div>
    );
  }

  return (
    <form action={enviar} className={`space-y-3 rounded-3xl bg-white/[0.04] p-6 ring-1 transition duration-700 sm:p-8 ${destaque ? "ring-2 ring-lume-400 shadow-[0_0_60px_-10px] shadow-lume-400/50" : "ring-white/10"}`}>
      <input type="hidden" name="t" ref={inicio} defaultValue="" />
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Não preencha<input name="empresa_site" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <input name="nome" required minLength={2} autoComplete="name" placeholder="Seu nome" className={campo} />
      <input
        name="telefone" required inputMode="tel" autoComplete="tel" placeholder="WhatsApp com DDD"
        value={fone} onChange={(e) => setFone(mascaraFone(e.target.value))} className={campo}
      />
      <div className="grid grid-cols-2 gap-3">
        <select name="cidade" defaultValue="" className={`${campo} appearance-none`} required>
          <option value="" disabled className="text-slate-900">Sua cidade</option>
          {CIDADES.map((c) => <option key={c} className="text-slate-900">{c}</option>)}
          <option className="text-slate-900">Outra cidade</option>
        </select>
        <select name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className={`${campo} appearance-none`}>
          <option value="residencial" className="text-slate-900">Casa</option>
          <option value="comercial" className="text-slate-900">Comércio</option>
          <option value="rural" className="text-slate-900">Rural</option>
          <option value="industrial" className="text-slate-900">Indústria</option>
        </select>
      </div>
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-forte-100/50">R$</span>
        <input
          name="conta" inputMode="numeric" placeholder="Valor médio da conta de luz"
          value={conta} onChange={(e) => setConta(e.target.value.replace(/[^\d,]/g, ""))}
          className={`${campo} pl-11`}
        />
      </div>
      <label className="flex items-start gap-3 pt-1 text-xs leading-relaxed text-forte-100/60">
        <input type="checkbox" name="consentimento" className="mt-0.5 h-4 w-4 shrink-0 accent-lume-400" />
        Aceito receber novidades e ofertas da {EMPRESA.nome}. Seus dados são usados só para o atendimento, conforme a LGPD, e você pode pedir a exclusão quando quiser.
      </label>
      {estado?.erro && <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-2.5 text-sm text-red-200 ring-1 ring-red-400/30">{estado.erro}</p>}
      <button
        disabled={enviando}
        className="botao-brilho flex w-full items-center justify-center gap-2 rounded-2xl bg-lume-400 px-5 py-4 text-base font-semibold text-forte-950 transition hover:bg-lume-300 disabled:opacity-70"
      >
        {enviando ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-forte-950/30 border-t-forte-950" /> Enviando…</> : "Receber minha proposta grátis"}
      </button>
      <p className="text-center text-xs text-forte-100/40">Sem compromisso. Respondemos pelo WhatsApp.</p>
    </form>
  );
}
