"use client";

import { useState, useTransition } from "react";
import { Icone } from "@/components/icone";
import { criarLinkAssinatura, cancelarLinkAssinatura } from "./assinatura-actions";

/** Painel de assinatura eletrônica: gerar link, copiar, mandar por WhatsApp, cancelar. */
export function PainelAssinatura({ contratoId, linkAtivo, telefone, cliente, bloqueado }: {
  contratoId: string; linkAtivo: string | null; telefone: string | null; cliente: string; bloqueado: string | null;
}) {
  const [link, setLink] = useState(linkAtivo);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [enviando, iniciar] = useTransition();
  const fone = telefone?.replace(/\D/g, "");
  const foneBR = fone && fone.length <= 11 ? `55${fone}` : fone;
  const mensagem = link ? `Olá, ${cliente.split(" ")[0]}! Segue o contrato da Lume Forte para você ler e assinar pelo celular: ${link}` : "";

  return (
    <section className="cartao p-5 print:hidden">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-forte-50 text-forte-600"><Icone nome="assinatura" /></span>
        <div className="flex-1">
          <h2 className="text-[15px] font-semibold text-forte-900">Assinatura eletrônica</h2>
          <p className="text-xs text-slate-500">O cliente abre o link, lê, confirma nome e CPF/CNPJ e assina. Guardamos data, IP e o código do texto assinado.</p>
        </div>
      </div>
      {bloqueado ? (
        <p className="mt-4 rounded-xl bg-lume-50 px-4 py-3 text-sm text-lume-600">{bloqueado}</p>
      ) : link ? (
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-2 rounded-xl bg-areia-50 p-2 ring-1 ring-areia-200">
            <Icone nome="link" className="ml-1 h-4 w-4 shrink-0 text-slate-400" />
            <input readOnly value={link} className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none" onFocus={(e) => e.target.select()} />
            <button type="button" onClick={async () => { await navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-forte-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50">
              {copiado ? "Copiado!" : "Copiar"}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {foneBR && (
              <a href={`https://wa.me/${foneBR}?text=${encodeURIComponent(mensagem)}`} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500">
                <Icone nome="conversa" className="h-4 w-4" /> Enviar por WhatsApp
              </a>
            )}
            <button type="button" disabled={enviando} onClick={() => iniciar(async () => { const r = await cancelarLinkAssinatura(contratoId); if (r.ok) setLink(null); else setErro(r.erro); })}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancelar link</button>
          </div>
          <p className="text-xs text-slate-500">O link vale 15 dias. Se o contrato mudar, gere um novo.</p>
        </div>
      ) : (
        <button type="button" disabled={enviando} onClick={() => iniciar(async () => { setErro(null); const r = await criarLinkAssinatura(contratoId); if (r.ok && r.link) setLink(r.link); else if (!r.ok) setErro(r.erro); })}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-lume-400 px-4 py-2 text-sm font-semibold text-forte-900 shadow-sm hover:bg-lume-300 disabled:opacity-50">
          {enviando ? "Gerando…" : "Gerar link de assinatura"}
        </button>
      )}
      {erro && <p role="alert" className="mt-3 text-sm text-rose-700">{erro}</p>}
    </section>
  );
}
