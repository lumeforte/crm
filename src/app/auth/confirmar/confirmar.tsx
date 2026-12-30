"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { entrarPeloLink } from "../actions";

/** Lê o link do e-mail (parte depois do "?" ou do "#"), abre a sessão e leva para criar a senha. */
export function Confirmar() {
  const [erro, setErro] = useState<string | null>(null);
  const lido = useRef(false);

  useEffect(() => {
    if (lido.current) return; // o link só pode ser lido uma vez
    lido.current = true;
    const busca = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.slice(1));
    // limpa o endereço: o acesso não deve ficar no histórico do navegador
    window.history.replaceState(null, "", "/auth/confirmar");

    const falha = hash.get("error_description") ?? busca.get("error_description");
    const tipo = hash.get("type") ?? busca.get("type") ?? "";
    const criarSenha = busca.get("criar") === "1"; // convite feito pelo CRM
    const link = hash.get("access_token") && hash.get("refresh_token")
      ? { tipo: "sessao" as const, access_token: hash.get("access_token")!, refresh_token: hash.get("refresh_token")! }
      : busca.get("code") ? { tipo: "codigo" as const, code: busca.get("code")! }
      : busca.get("token_hash") ? { tipo: "hash" as const, token_hash: busca.get("token_hash")!, type: (tipo || "invite") as "invite" }
      : null;

    if (falha || !link) {
      queueMicrotask(() => setErro(falha ? "Este link expirou ou já foi usado. Peça um novo ao administrador ou use “Esqueci minha senha”." : "Link incompleto. Abra de novo o link do e-mail."));
      return;
    }
    entrarPeloLink(link).then((r) => {
      if (!r.ok) setErro(r.erro);
      // convite, recuperação ou link sem tipo (código de "esqueci a senha"): criar senha
      else window.location.replace(tipo === "magiclink" && !criarSenha ? "/hoje" : "/definir-senha");
    });
  }, []);

  if (erro) {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{erro}</p>
        <div className="flex gap-4 text-sm">
          <Link href="/esqueci-senha" className="font-medium text-forte-600 hover:underline">Pedir novo link</Link>
          <Link href="/login" className="font-medium text-forte-600 hover:underline">Ir para o login</Link>
        </div>
      </div>
    );
  }
  return <p className="text-sm text-slate-600">Só um instante…</p>;
}
