"use client";

import { Icone } from "./icone";

export function BotaoImprimir({ className, texto = "Imprimir / salvar PDF" }: { className: string; texto?: string }) {
  return (
    <button onClick={() => window.print()} className={className}>
      <Icone nome="imprimir" className="h-4 w-4" /> {texto}
    </button>
  );
}
