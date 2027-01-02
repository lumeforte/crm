"use client";

import { useTransition } from "react";
import { excluirCompraMaterial, receberMaterial } from "../actions";

export function BotoesMaterial({ id, recebido }: { id: string; recebido: boolean }) {
  const [salvando, iniciar] = useTransition();
  return (
    <span className="inline-flex items-center gap-3 whitespace-nowrap">
      {!recebido && (
        <button type="button" disabled={salvando} className="text-sm font-medium text-forte-600 hover:underline"
          onClick={() => iniciar(async () => { await receberMaterial(id); })}>
          Recebido
        </button>
      )}
      <button type="button" disabled={salvando} className="text-xs text-slate-400 hover:text-red-700"
        onClick={() => { if (confirm("Excluir esta compra? O custo da obra e a conta ainda não paga também saem.")) iniciar(async () => { await excluirCompraMaterial(id); }); }}>
        Excluir
      </button>
    </span>
  );
}
