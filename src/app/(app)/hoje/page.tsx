import { Suspense } from "react";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { Ranking, type LinhaRanking } from "@/components/ranking";
import { RegistrarHoje, type ItemContagem } from "./registrar-hoje";
import { Conteudo, Cartao, Carregando, Vazio, Indicador, botao } from "@/components/ui";
import { DIA_MS, dataHora, brl } from "@/lib/formato";
import { agoraDaRequisicao } from "@/lib/tempo";
import { alternarTarefa } from "../cards/[id]/actions";

export default function PaginaHoje() {
  return <Suspense fallback={<Carregando />}><MeuDia /></Suspense>;
}

function saudacao(h: number) {
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

async function MeuDia() {
  const eu = await usuarioAtual();
  const supabase = await supabaseServer();
  const t = await agoraDaRequisicao();
  const horaBR = new Date(t - 3 * 3600_000);
  const fimDoDia = new Date(Date.UTC(horaBR.getUTCFullYear(), horaBR.getUTCMonth(), horaBR.getUTCDate(), 23, 59, 59) + 3 * 3600_000).toISOString();
  const inicioDoDia = new Date(Date.parse(fimDoDia) - DIA_MS + 1000).toISOString();
  const inicioMes = `${horaBR.toISOString().slice(0, 7)}-01`;

  const [{ data: tarefas }, { data: meusCards }, { data: agenda }, { data: vendasMes }, { data: metasCfg }, { data: ranking }, { data: contagens }, { count: ligacoesCrm }, { count: propostasHoje }, { data: metaMes }] = await Promise.all([
    supabase.from("tarefas").select("id, titulo, prazo, card:cards(id, numero, cliente:clientes(nome))")
      .eq("responsavel_id", eu.id).is("concluida_em", null).or(`prazo.is.null,prazo.lte.${fimDoDia}`).order("prazo", { nullsFirst: false }).limit(50),
    supabase.from("cards").select("id, numero, ultimo_contato_em, criado_em, valor, cliente:clientes(nome, telefone), posicoes:card_posicoes(funil_id, etapa:etapas(nome, dias_alerta, tipo))")
      .eq("responsavel_id", eu.id).eq("situacao", "aberto").limit(300),
    supabase.from("cards").select("id, numero, agendado_em, cliente:clientes(nome)")
      .eq("responsavel_id", eu.id).gte("agendado_em", inicioDoDia).lte("agendado_em", fimDoDia).order("agendado_em"),
    supabase.from("cards").select("valor").eq("responsavel_id", eu.id).eq("situacao", "ganho").gte("fechado_em", inicioMes),
    supabase.from("config").select("valor").eq("chave", "metas").maybeSingle(),
    supabase.rpc("ranking_vendedores", { p_inicio: inicioMes, p_fim: horaBR.toISOString().slice(0, 10) }),
    supabase.from("contagens").select("tipo").eq("autor_id", eu.id).gte("criado_em", inicioDoDia),
    supabase.from("atividades").select("id", { count: "exact", head: true }).eq("autor_id", eu.id).in("tipo", ["ligacao", "whatsapp"]).gte("criado_em", inicioDoDia),
    supabase.from("propostas").select("id", { count: "exact", head: true }).eq("criado_por", eu.id).gte("criado_em", inicioDoDia),
    supabase.rpc("meta_do_mes", { p_mes: inicioMes.slice(0, 7), p_unidade: eu.unidade_id }).maybeSingle(),
  ]);

  type CardAlerta = { id: string; numero: number; ultimo_contato_em: string | null; criado_em: string; valor: number | null;
    cliente: { nome: string; telefone: string | null } | null; posicoes: { funil_id: string; etapa: { nome: string; dias_alerta: number | null; tipo: string } }[] };
  const semContato = ((meusCards ?? []) as unknown as CardAlerta[])
    .map((c) => {
      const pos = c.posicoes.find((p) => p.etapa.dias_alerta != null && p.etapa.tipo === "normal");
      const dias = Math.floor((t - Date.parse(c.ultimo_contato_em ?? c.criado_em)) / DIA_MS);
      return { ...c, pos, dias };
    })
    .filter((c) => c.pos && c.dias >= (c.pos.etapa.dias_alerta ?? 0))
    .sort((a, b) => b.dias - a.dias);

  const metas = {
    ...((metasCfg?.valor ?? {}) as { ligacoes_dia?: number; propostas_dia?: number; visitas_dia?: number; followups_dia?: number; prospeccoes_dia?: number }),
    // meta de faturamento do mês: da unidade > do mês > padrão (Configurações → Metas por mês)
    faturamento_mensal_vendedor: Number((metaMes as { faturamento_vendedor: number | null } | null)?.faturamento_vendedor ?? 0) || undefined,
  };
  const manual = (tipo: string) => (contagens ?? []).filter((c) => c.tipo === tipo).length;
  const itensHoje: ItemContagem[] = [
    { tipo: "ligacao", rotulo: "Ligações", icone: "telefone", manual: manual("ligacao"), feito: manual("ligacao") + (ligacoesCrm ?? 0), meta: metas.ligacoes_dia ?? 0 },
    { tipo: "proposta", rotulo: "Propostas", icone: "propostas", manual: manual("proposta"), feito: manual("proposta") + (propostasHoje ?? 0), meta: metas.propostas_dia ?? 0 },
    { tipo: "visita", rotulo: "Visitas", icone: "casa", manual: manual("visita"), feito: manual("visita"), meta: metas.visitas_dia ?? 0 },
    { tipo: "followup", rotulo: "Follow-ups", icone: "conversa", manual: manual("followup"), feito: manual("followup"), meta: metas.followups_dia ?? 0 },
    { tipo: "prospeccao", rotulo: "Prospecção", icone: "busca", manual: manual("prospeccao"), feito: manual("prospeccao"), meta: metas.prospeccoes_dia ?? 0 },
  ];
  const vendido = (vendasMes ?? []).reduce((s, c) => s + Number(c.valor ?? 0), 0);
  const primeiroNome = eu.nome.split(" ")[0];

  return (
    <>
      <Conteudo largo>
        <section className="entrar relative mt-4 overflow-hidden rounded-3xl bg-gradient-to-br from-forte-800 via-forte-900 to-forte-950 px-6 py-7 text-white shadow-lg shadow-forte-900/20 md:px-8">
          <svg viewBox="0 0 200 200" className="pointer-events-none absolute -right-10 -top-16 h-64 w-64 text-lume-400/25" aria-hidden="true">
            <circle cx="100" cy="100" r="38" fill="currentColor" />
            {Array.from({ length: 12 }, (_, i) => (
              <rect key={i} x="97" y="22" width="6" height="30" rx="3" fill="currentColor" transform={`rotate(${i * 30} 100 100)`} />
            ))}
          </svg>
          <p className="text-sm font-medium text-lume-300 first-letter:uppercase">
            {new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" }).format(t)}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">{saudacao(horaBR.getUTCHours())}, {primeiroNome}</h1>
          <p className="mt-1 max-w-lg text-sm text-forte-100/80">
            {(tarefas?.length ?? 0) + semContato.length === 0
              ? "Tudo em dia por aqui. Bom momento para buscar novos clientes."
              : `Você tem ${tarefas?.length ?? 0} ${tarefas?.length === 1 ? "tarefa" : "tarefas"} e ${semContato.length} ${semContato.length === 1 ? "cliente esperando" : "clientes esperando"} retorno.`}
          </p>
          <div className="relative mt-5 flex flex-wrap gap-2">
            <Link href="/propostas/nova" className={botao.destaque}>Nova proposta</Link>
            <Link href="/contratos/novo" className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/15">
              Novo contrato
            </Link>
            <Link href="/funil/leads" className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/15">
              Novo cliente
            </Link>
            <Link href="/funil/vendas" className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/15">
              Funil de vendas
            </Link>
          </div>
        </section>

        <RegistrarHoje itens={itensHoje} somenteLeitura={eu.permissoes.includes("somente.leitura")} />

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Indicador icone="tarefa" tom="azul" rotulo="Tarefas para hoje" valor={tarefas?.length ?? 0} detalhe="incluindo atrasadas" />
          <Indicador icone="alerta" tom="lume" alerta={semContato.length > 0} rotulo="Clientes sem contato" valor={semContato.length} detalhe="passaram do prazo da etapa" />
          <Indicador icone="clientes" tom="roxo" rotulo="Meus clientes em aberto" valor={meusCards?.length ?? 0} detalhe={brl((meusCards ?? []).reduce((t, c) => t + Number(c.valor ?? 0), 0)) + " em negociação"} />
          <Indicador icone="dinheiro" tom="forte" rotulo="Vendido no mês" valor={brl(vendido)} detalhe={metas.faturamento_mensal_vendedor ? `meta: ${brl(metas.faturamento_mensal_vendedor)}` : `${vendasMes?.length ?? 0} vendas`} />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Cartao titulo="Minhas tarefas">
            {tarefas?.length ? (
              <ul className="divide-y divide-slate-100">
                {tarefas.map((tf) => {
                  const card = tf.card as unknown as { id: string; numero: number; cliente: { nome: string } | null };
                  const atrasada = tf.prazo && Date.parse(tf.prazo) < t;
                  return (
                    <li key={tf.id} className="flex items-center gap-3 py-2.5">
                      <form action={async () => { "use server"; await alternarTarefa(tf.id, card.id, true); }}>
                        <button title="Concluir" aria-label={`Concluir: ${tf.titulo}`} className="h-5 w-5 rounded-md border-2 border-slate-300 transition hover:border-forte-600 hover:bg-forte-50" />
                      </form>
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="text-forte-900">{tf.titulo}</p>
                        <p className="text-xs text-slate-500">
                          <Link href={`/cards/${card.id}`} className="hover:underline">{card.cliente?.nome} #{card.numero}</Link>
                          {" · "}<span className={atrasada ? "font-medium text-red-700" : ""}>{tf.prazo ? dataHora(tf.prazo) : "sem prazo"}</span>
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : <Vazio>Nenhuma tarefa para hoje. 🎉</Vazio>}
          </Cartao>

          <div className="space-y-6">
            {(ranking?.length ?? 0) > 0 && (
              <Cartao titulo="Ranking do mês" acoes={<Link href="/relatorios" className={botao.link}>Ver completo</Link>}>
                <Ranking linhas={(ranking ?? []) as LinhaRanking[]} meta={metas.faturamento_mensal_vendedor} limite={5} />
              </Cartao>
            )}
            <Cartao titulo="Agenda de hoje">
              {agenda?.length ? (
                <ul className="divide-y divide-slate-100">
                  {agenda.map((a) => (
                    <li key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                      <Link href={`/cards/${a.id}`} className="font-medium text-forte-900 hover:underline">{(a.cliente as unknown as { nome: string } | null)?.nome}</Link>
                      <span className="text-slate-500">{dataHora(a.agendado_em).slice(-5)}</span>
                    </li>
                  ))}
                </ul>
              ) : <Vazio>Nenhuma visita ou compromisso marcado para hoje.</Vazio>}
            </Cartao>

            <Cartao titulo="Retomar contato" acoes={<Link href="/funil/leads" className={botao.link}>Ver funis</Link>}>
              {semContato.length ? (
                <ul className="divide-y divide-slate-100">
                  {semContato.slice(0, 15).map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <div className="min-w-0">
                        <Link href={`/cards/${c.id}`} className="font-medium text-forte-900 hover:underline">{c.cliente?.nome}</Link>
                        <p className="text-xs text-slate-500">{c.pos?.etapa.nome}</p>
                      </div>
                      <span className="shrink-0 rounded-md bg-rose-50 px-1.5 py-0.5 text-xs font-medium text-rose-700">{c.dias}d sem contato</span>
                    </li>
                  ))}
                </ul>
              ) : <Vazio>Todos os seus clientes estão em dia.</Vazio>}
            </Cartao>
          </div>
        </div>
      </Conteudo>
    </>
  );
}
