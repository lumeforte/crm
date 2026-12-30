"use client";

import { useState, type ReactNode } from "react";

/** Campo de senha com botão para mostrar ou esconder o que foi digitado. */
export function CampoSenha({ rotulo, nome, autoComplete = "current-password", obrigatorio = true, asterisco = true, ajuda, extra }: {
  rotulo: string; nome: string; autoComplete?: "current-password" | "new-password";
  obrigatorio?: boolean; asterisco?: boolean; ajuda?: string; extra?: ReactNode;
}) {
  const [visivel, setVisivel] = useState(false);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={nome} className="text-sm font-medium text-forte-900">
          {rotulo}{obrigatorio && asterisco && <span className="text-red-600"> *</span>}
        </label>
        {extra}
      </div>
      <div className="relative mt-1">
        <input id={nome} name={nome} type={visivel ? "text" : "password"} autoComplete={autoComplete} required={obrigatorio}
          autoCapitalize="none" autoCorrect="off" spellCheck={false}
          className="w-full rounded-lg border border-slate-300 py-2.5 pl-3 pr-12 outline-none focus:border-forte-600 focus:ring-2 focus:ring-forte-100" />
        <button type="button" onClick={() => setVisivel((v) => !v)}
          aria-label={visivel ? "Esconder senha" : "Mostrar senha"} aria-pressed={visivel} title={visivel ? "Esconder senha" : "Mostrar senha"}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-slate-500 hover:text-forte-700 focus-visible:outline-2 focus-visible:outline-forte-600">
          {visivel ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 3l18 18" /><path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3.1 4" />
              <path d="M6.6 6.6A16.6 16.6 0 0 0 2.5 12S6 19 12 19a9.8 9.8 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" /><circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
      {ajuda && <p className="mt-1 text-xs text-slate-500">{ajuda}</p>}
    </div>
  );
}
