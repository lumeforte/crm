"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { estiloCampo, botao } from "@/components/ui";
import { assinar } from "./actions";

export function FormAssinar({ token }: { token: string }) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  return (
    <form className="cartao space-y-4 p-6" onSubmit={(e) => {
      e.preventDefault(); // não limpa o que o cliente digitou se der erro
      const f = new FormData(e.currentTarget);
      iniciar(async () => {
        setErro(null);
        const r = await assinar(token, f);
        if (r.ok) router.refresh(); else setErro(r.erro);
      });
    }}>
      <h2 className="text-[15px] font-semibold text-forte-900">Assinar</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="text-sm font-medium text-slate-700">Nome completo</span><input name="nome" required autoComplete="name" className={estiloCampo} /></label>
        <label className="block"><span className="text-sm font-medium text-slate-700">CPF ou CNPJ (empresa: o seu CPF de representante também vale)</span><input name="documento" required inputMode="numeric" className={estiloCampo} /></label>
      </div>
      <label className="flex items-start gap-3 text-sm text-slate-700">
        <input type="checkbox" name="aceite" required className="mt-1 h-4 w-4" />
        Li o contrato inteiro e concordo com os termos. Entendo que esta assinatura eletrônica tem o mesmo valor da minha assinatura no papel.
      </label>
      {erro && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-100">{erro}</p>}
      <button disabled={enviando} className={`${botao.destaque} w-full py-3 text-base`}>{enviando ? "Assinando…" : "Assinar contrato"}</button>
      <p className="text-xs text-slate-500">Registramos data, hora, endereço IP e navegador para comprovar a assinatura.</p>
    </form>
  );
}
