"use client";

import { useState, useTransition } from "react";
import { redefinirSenha } from "./actions";

/** Envia à pessoa o link de criar nova senha. */
export function BotaoRedefinir({ email }: { email: string }) {
  const [enviando, iniciar] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <span className="relative">
      <button type="button" disabled={enviando} title="Enviar link de nova senha"
        onClick={() => { if (confirm(`Enviar para ${email} um link para criar uma nova senha?`)) iniciar(async () => { const r = await redefinirSenha(email); setMsg(r.ok ? r.mensagem ?? "Enviado." : r.erro); }); }}
        className="rounded-xl px-3 py-2 text-sm font-medium text-forte-700 transition hover:bg-forte-50 disabled:opacity-50">
        {enviando ? "Enviando…" : "Nova senha"}
      </button>
      {msg && <span role="status" className="absolute right-0 top-full z-10 mt-1 w-64 rounded-lg bg-forte-900 px-3 py-2 text-xs text-white shadow-lg">{msg}</span>}
    </span>
  );
}
