"use client";

import { useState, useTransition } from "react";
import { botao } from "@/components/ui";
import { ROTULO_COMPRA, type StatusCompra } from "@/lib/compras";
import { escolherCotacao, excluirCotacao, moverPedido } from "../../actions";
import { CamposEtapa, type Fornecedor } from "../../campos-etapa";

/** Próximo passo da compra: pede os dados da etapa e avança. */
export function ProximoPasso({ id, proxima, valores, fornecedores }: {
  id: string; proxima: StatusCompra; valores: Record<string, unknown>; fornecedores: Fornecedor[];
}) {
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  return (
    <form className="space-y-5" onSubmit={(e) => {
      e.preventDefault();
      const form = new FormData(e.currentTarget);
      setErro(null);
      iniciar(async () => {
        const r = await moverPedido(id, proxima, form);
        if (!r.ok) setErro(r.erro);
      });
    }}>
      <CamposEtapa key={proxima} destino={proxima} valores={valores} fornecedores={fornecedores} />
      {erro && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{erro}</p>}
      <div className="flex justify-end">
        <button type="submit" disabled={salvando} className={botao.primario}>
          {salvando ? "Salvando…" : `Marcar como “${ROTULO_COMPRA[proxima]}”`}
        </button>
      </div>
    </form>
  );
}

/** Mudar de etapa sem formulário (voltar uma etapa, arquivar, reabrir, iniciar cotação). */
export function BotaoEtapa({ id, status, rotulo, estilo = "secundario", confirmar }: {
  id: string; status: StatusCompra; rotulo: string; estilo?: keyof typeof botao; confirmar?: string;
}) {
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button type="button" disabled={salvando} className={botao[estilo]}
        onClick={() => {
          if (confirmar && !confirm(confirmar)) return;
          setErro(null);
          iniciar(async () => { const r = await moverPedido(id, status); if (!r.ok) setErro(r.erro); });
        }}>
        {salvando ? "…" : rotulo}
      </button>
      {erro && <span role="alert" className="max-w-xs text-right text-xs text-red-700">{erro}</span>}
    </span>
  );
}

export function AcoesCotacao({ pedidoId, cotacaoId, escolhida, podeEscolher }: {
  pedidoId: string; cotacaoId: string; escolhida: boolean; podeEscolher: boolean;
}) {
  const [salvando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-3">
      {escolhida ? (
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Escolhida</span>
      ) : podeEscolher ? (
        <button type="button" disabled={salvando} className={botao.link}
          onClick={() => iniciar(async () => { const r = await escolherCotacao(pedidoId, cotacaoId); if (!r.ok) setErro(r.erro); })}>
          {salvando ? "…" : "Escolher"}
        </button>
      ) : null}
      {podeEscolher && (
        <button type="button" disabled={salvando} aria-label="Excluir cotação" className="text-xs text-slate-400 hover:text-red-700"
          onClick={() => { if (confirm("Excluir esta cotação?")) iniciar(async () => { await excluirCotacao(pedidoId, cotacaoId); }); }}>
          Excluir
        </button>
      )}
      {erro && <span role="alert" className="text-xs text-red-700">{erro}</span>}
    </span>
  );
}

