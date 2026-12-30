import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Marca } from "@/components/marca";
import { TextoContrato } from "@/components/texto-contrato";
import { supabaseServer } from "@/lib/supabase/server";
import { preencherModelo } from "@/lib/contrato";
import { sha256 } from "@/lib/hash";
import { dataHora } from "@/lib/formato";
import { FormAssinar } from "./form";

export const metadata: Metadata = { title: "Assinar contrato · Lume Forte", robots: { index: false, follow: false } };

/** Página pública que o cliente abre pelo link: lê o contrato e assina. */
export default function PaginaAssinar(props: PageProps<"/assinar/[token]">) {
  return (
    <main className="min-h-screen bg-areia-50">
      <header className="border-b border-areia-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4"><Marca /><span className="text-xs text-slate-500">Assinatura eletrônica</span></div>
      </header>
      <Suspense fallback={<p className="p-10 text-center text-sm text-slate-500">Carregando contrato…</p>}>
        <Conteudo params={props.params} />
      </Suspense>
    </main>
  );
}

async function Conteudo({ params }: { params: PageProps<"/assinar/[token]">["params"] }) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/.test(token)) notFound();
  const supabase = await supabaseServer();
  const { data } = await supabase.rpc("contrato_para_assinar", { p_token: token });
  const c = (data as { numero: number; corpo: string; dados: Record<string, unknown>; texto_sha256: string; situacao: string; assinado_em: string | null; assinante_nome: string | null }[] | null)?.[0];
  if (!c) notFound();

  const { texto } = preencherModelo(c.corpo, c.dados);
  const codigo = sha256(texto);
  const mudou = codigo !== c.texto_sha256;

  const aviso =
    c.situacao === "assinado" ? `Contrato assinado por ${c.assinante_nome} em ${dataHora(c.assinado_em!)}. Obrigado!` :
    c.situacao === "assinado_outro" ? "Este contrato já foi assinado." :
    c.situacao === "expirado" ? "Este link expirou. Peça um novo ao seu consultor." :
    c.situacao === "cancelado" ? "Este link foi cancelado. Peça um novo ao seu consultor." :
    mudou ? "O contrato foi alterado depois do envio. Peça um novo link ao seu consultor." : null;

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-5 py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-forte-900">Contrato nº {c.numero}</h1>
        <p className="mt-1 text-sm text-slate-600">Leia com atenção. No final, confirme seu nome e documento para assinar.</p>
      </div>
      {aviso && <p role="status" className={`rounded-xl px-4 py-3 text-sm ring-1 ${c.situacao === "assinado" ? "bg-emerald-50 text-emerald-800 ring-emerald-100" : "bg-lume-50 text-lume-600 ring-lume-100"}`}>{aviso}</p>}
      <article className="cartao p-6 md:p-10"><TextoContrato texto={texto} /></article>
      {!aviso && <FormAssinar token={token} />}
      <p className="pb-6 text-center text-xs text-slate-400">Código de verificação do texto: <span className="break-all font-mono">{codigo}</span></p>
    </div>
  );
}
