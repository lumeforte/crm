import { Suspense } from "react";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { Cabecalho, Conteudo, Cartao, Carregando, Vazio, Indicador, botao } from "@/components/ui";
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

  const [{ data: tarefas }, { data: meusCards }, { data: agenda }, { data: vendasMes }, { count: contatosHoje }, { data: metasCfg }] = await Promise.all([
    supabase.from("tarefas").select("id, titulo, prazo, card:cards(id, numero, cliente:clientes(nome))")
      .eq("responsavel_id", eu.id).is("concluida_em", null).or(`prazo.is.null,prazo.lte.${fimDoDia}`).order("prazo", { nullsFirst: false }).limit(50),
    supabase.from("cards").select("id, numero, ultimo_contato_em, criado_em, valor, cliente:clientes(nome, telefone), posicoes:card_posicoes(funil_id, etapa:etapas(nome, dias_alerta, tipo))")
      .eq("responsavel_id", eu.id).eq("situacao", "aberto").limit(300),
    supabase.from("cards").select("id, numero, agendado_em, cliente:clientes(nome)")
      .eq("responsavel_id", eu.id).gte("agendado_em", inicioDoDia).lte("agendado_em", fimDoDia).order("agendado_em"),
    supabase.from("cards").select("valor").eq("responsavel_id", eu.id).eq("situacao", "ganho").gte("fechado_em", inicioMes),
    supabase.from("atividades").select("id", { count: "exact", head: true }).eq("autor_id", eu.id).gte("criado_em", inicioDoDia),
    supabase.from("config").select("valor").eq("chave", "metas").maybeSingle(),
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

  const metas = (metasCfg?.valor ?? {}) as { ligacoes_dia?: number; faturamento_mensal_vendedor?: number };
  const vendido = (vendasMes ?? []).reduce((s, c) => s + Number(c.valor ?? 0), 0);
  const primeiroNome = eu.nome.split(" ")[0];

  return (
    <>
      <Cabecalho titulo={`${saudacao(horaBR.getUTCHours())}, ${primeiroNome}`} subtitulo="O que precisa da sua atenção hoje." />
      <Conteudo largo>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Indicador rotulo="Tarefas para hoje" valor={tarefas?.length ?? 0} detalhe="incluindo atrasadas" />
          <Indicador rotulo="Clientes sem contato" valor={semContato.length} detalhe="passaram do prazo da etapa" />
          <Indicador rotulo="Contatos registrados hoje" valor={contatosHoje ?? 0} detalhe={metas.ligacoes_dia ? `meta: ${metas.ligacoes_dia}` : undefined} />
          <Indicador rotulo="Vendido no mês" valor={brl(vendido)} detalhe={metas.faturamento_mensal_vendedor ? `meta: ${brl(metas.faturamento_mensal_vendedor)}` : `${vendasMes?.length ?? 0} vendas`} />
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
                        <button title="Concluir" className="h-5 w-5 rounded border border-slate-300 hover:border-forte-600 hover:bg-forte-50" />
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
                      <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">{c.dias}d sem contato</span>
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
