"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { excluirCard } from "./actions";

/** Excluir o card de vez (só quem tem permissão). Pede confirmação digitando o nome. */
export function BotaoExcluirCard({ id, nome }: { id: string; nome: string }) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  return (
    <button type="button" disabled={enviando}
      onClick={() => {
        const digitado = prompt(`Excluir ${nome} de vez? Propostas, tarefas, histórico e contratos não assinados também serão apagados.\n\nPara confirmar, digite: EXCLUIR`);
        if (digitado?.trim().toUpperCase() !== "EXCLUIR") return;
        iniciar(async () => {
          const r = await excluirCard(id);
          if (r.ok) router.push("/funil/leads");
          else alert(r.erro);
        });
      }}
      className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50">
      {enviando ? "Excluindo…" : "Excluir"}
    </button>
  );
}
