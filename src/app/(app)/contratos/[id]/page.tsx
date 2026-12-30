import { Suspense } from "react";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { Cabecalho, Carregando, Selo, botao } from "@/components/ui";
import { BotaoImprimir } from "@/components/botao-imprimir";
import { TextoContrato } from "@/components/texto-contrato";
import { preencherModelo } from "@/lib/contrato";
import { STATUS_DOC, dataHora } from "@/lib/formato";
import { AcoesStatus } from "../status";

export default function PaginaContrato({ params }: PageProps<"/contratos/[id]">) {
  return <Suspense fallback={<Carregando />}><Contrato params={params} /></Suspense>;
}

async function Contrato({ params }: Pick<PageProps<"/contratos/[id]">, "params">) {
  const { id } = await params;
  const supabase = await supabaseServer();
  const { data: c } = await supabase.from("contratos")
    .select("id, numero, status, dados, criado_em, assinado_em, card:cards(id, cliente:clientes(nome)), modelo:contrato_modelos(nome, versao, corpo)")
    .eq("id", id).maybeSingle();
  if (!c) notFound();
  const modelo = c.modelo as unknown as { nome: string; versao: number; corpo: string };
  const card = c.card as unknown as { id: string; cliente: { nome: string } };
  const { texto, faltando } = preencherModelo(modelo.corpo, c.dados as Record<string, unknown>);
  const s = STATUS_DOC[c.status];

  return (
    <>
      <Cabecalho voltar={`/cards/${card.id}?aba=contratos`}
        titulo={<span className="flex items-center gap-3">Contrato #{c.numero} <Selo cor={s.cor}>{s.rotulo}</Selo></span>}
        subtitulo={`${card.cliente.nome} · modelo "${modelo.nome}" v${modelo.versao} · criado em ${dataHora(c.criado_em)}${c.assinado_em ? ` · assinado em ${dataHora(c.assinado_em)}` : ""}`}
        acoes={<BotaoImprimir className={botao.secundario} />} />
      <main className="mx-auto w-full max-w-4xl space-y-4 p-6 print:max-w-none print:p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 print:hidden">
          <AcoesStatus id={c.id} status={c.status} />
        </div>
        {faltando.length > 0 && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 print:hidden">
            <strong>Faltam {faltando.length} informações</strong> (destacadas em vermelho no texto). Complete os dados do cliente ou da empresa
            (Configurações) e gere o contrato de novo antes de enviar: {faltando.join(", ")}.
          </div>
        )}
        <article className="rounded-xl border border-slate-200 bg-white p-10 shadow-sm print:border-0 print:p-0 print:shadow-none">
          <TextoContrato texto={texto} />
          <div className="mt-16 grid gap-12 sm:grid-cols-2 print:grid-cols-2">
            {["CONTRATADA", "CONTRATANTE"].map((p) => (
              <div key={p} className="border-t border-slate-400 pt-2 text-center text-sm text-slate-600">{p}</div>
            ))}
          </div>
        </article>
      </main>
    </>
  );
}
