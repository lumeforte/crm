"use client";

import { useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import type { Resultado } from "@/lib/resultado";

/** Formulário ligado a uma ação do servidor: mostra "Salvando…", o erro ou a confirmação. */
export function FormAcao({ acao, children, className = "space-y-4", limpar = false, aoSalvar, irPara }: {
  acao: (form: FormData) => Promise<Resultado>;
  children: ReactNode;
  className?: string;
  limpar?: boolean;
  aoSalvar?: () => void;
  irPara?: (r: Extract<Resultado, { ok: true }>) => string | undefined;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [estado, setEstado] = useState<Resultado | null>(null);
  const router = useRouter();

  return (
    <form ref={ref} className={className} action={async (form) => {
      const r = await acao(form);
      setEstado(r);
      if (r.ok) {
        if (limpar) ref.current?.reset();
        aoSalvar?.();
        const destino = irPara?.(r);
        if (destino) router.push(destino);
      }
    }}>
      {children}
      {estado && !estado.ok && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{estado.erro}</p>}
      {estado?.ok && estado.mensagem && <p role="status" className="rounded-lg bg-forte-50 px-3 py-2 text-sm text-forte-700">{estado.mensagem}</p>}
    </form>
  );
}

export function BotaoEnviar({ children, className, pendente = "Salvando…" }: { children: ReactNode; className: string; pendente?: string }) {
  const { pending } = useFormStatus();
  return <button disabled={pending} className={className}>{pending ? pendente : children}</button>;
}
