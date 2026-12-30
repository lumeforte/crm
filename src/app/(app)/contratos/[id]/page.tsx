import { Suspense } from "react";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { PainelAssinatura } from "../assinatura";
import { agoraDaRequisicao } from "@/lib/tempo";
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
    .select("id, numero, status, dados, criado_em, assinado_em, card:cards(id, cliente:clientes(nome, telefone)), modelo:contrato_modelos(nome, versao, corpo)")
    .eq("id", id).maybeSingle();
  if (!c) notFound();
  const modelo = c.modelo as unknown as { nome: string; versao: number; corpo: string };
  const card = c.card as unknown as { id: string; cliente: { nome: string; telefone: string | null } };
  const { data: assinaturas } = await supabase.from("assinaturas")
    .select("token, criado_em, expira_em, cancelado_em, assinado_em, assinante_nome, assinante_documento, assinante_ip, assinante_navegador, texto_sha256")
    .eq("contrato_id", c.id).order("criado_em", { ascending: false });
  const assinada = assinaturas?.find((a) => a.assinado_em);
  const agora = await agoraDaRequisicao();
  const ativa = assinaturas?.find((a) => !a.assinado_em && !a.cancelado_em && Date.parse(a.expira_em) > agora);
  const h = await headers();
  const origem = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const { texto, faltando } = preencherModelo(modelo.corpo, c.dados as Record<string, unknown>);
  const s = STATUS_DOC[c.status];

  return (
    <>
      <Cabecalho voltar={`/cards/${card.id}?aba=contratos`}
        titulo={<span className="flex items-center gap-3">Contrato #{c.numero} <Selo cor={s.cor}>{s.rotulo}</Selo></span>}
        subtitulo={`${card.cliente.nome} · modelo "${modelo.nome}" v${modelo.versao} · criado em ${dataHora(c.criado_em)}${c.assinado_em ? ` · assinado em ${dataHora(c.assinado_em)}` : ""}`}
        acoes={<BotaoImprimir className={botao.secundario} />} />
      <main className="mx-auto w-full max-w-4xl space-y-5 px-6 pb-12 pt-5 md:px-10 print:max-w-none print:p-0">
        {(c.status === "rascunho" || c.status === "enviado") && (
          <PainelAssinatura contratoId={c.id} cliente={card.cliente.nome} telefone={card.cliente.telefone}
            linkAtivo={ativa ? `${origem}/assinar/${ativa.token}` : null}
            bloqueado={faltando.length ? "Complete as informações em vermelho antes de mandar para assinatura." : null} />
        )}
        {assinada && (
          <section className="cartao border-l-4 border-emerald-500 p-5 text-sm">
            <h2 className="font-semibold text-emerald-800">Assinado eletronicamente</h2>
            <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-slate-700 sm:grid-cols-2">
              <div><dt className="inline text-slate-500">Por: </dt><dd className="inline">{assinada.assinante_nome} ({assinada.assinante_documento})</dd></div>
              <div><dt className="inline text-slate-500">Em: </dt><dd className="inline">{dataHora(assinada.assinado_em!)}</dd></div>
              <div><dt className="inline text-slate-500">IP: </dt><dd className="inline">{assinada.assinante_ip}</dd></div>
              <div className="truncate"><dt className="inline text-slate-500">Navegador: </dt><dd className="inline" title={assinada.assinante_navegador ?? ""}>{assinada.assinante_navegador}</dd></div>
              <div className="sm:col-span-2"><dt className="inline text-slate-500">Código do texto (SHA-256): </dt><dd className="inline break-all font-mono text-xs">{assinada.texto_sha256}</dd></div>
            </dl>
          </section>
        )}
        <div className="cartao flex flex-wrap items-center justify-between gap-3 p-4 print:hidden">
          <AcoesStatus id={c.id} status={c.status} />
        </div>
        {faltando.length > 0 && (
          <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800 ring-1 ring-red-100 print:hidden">
            <strong>Faltam {faltando.length} informações</strong> (destacadas em vermelho no texto). Complete os dados do cliente ou da empresa
            (Configurações) e gere o contrato de novo antes de enviar: {faltando.join(", ")}.
          </div>
        )}
        <article className="cartao p-8 md:p-12 print:rounded-none print:p-0 print:shadow-none">
          <TextoContrato texto={texto} />
        </article>
      </main>
    </>
  );
}
