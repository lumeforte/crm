import { Suspense } from "react";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { Cabecalho, Conteudo, Cartao, Carregando, Indicador, Vazio, SemPermissao } from "@/components/ui";
import { brl, numero } from "@/lib/formato";
import { agoraDaRequisicao } from "@/lib/tempo";
import { Ranking, type LinhaRanking } from "@/components/ranking";

export default function PaginaRelatorios(props: PageProps<"/relatorios">) {
  return (
    <>
      <Cabecalho titulo="Relatórios" subtitulo="Vendas pela data real de fechamento, funil de vendas, rankings e motivos de perda." />
      <Suspense fallback={<Carregando />}><Relatorios searchParams={props.searchParams} /></Suspense>
    </>
  );
}

const dataValida = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

async function Relatorios({ searchParams }: { searchParams: PageProps<"/relatorios">["searchParams"] }) {
  const eu = await usuarioAtual();
  if (!eu.permissoes.includes("relatorios.ver")) return <Conteudo><SemPermissao /></Conteudo>;
  const supabase = await supabaseServer();
  const hoje = new Date((await agoraDaRequisicao()) - 3 * 3600_000);
  const inicioMes = `${hoje.toISOString().slice(0, 7)}-01`;
  const sp = await searchParams;
  const hojeTxt = hoje.toISOString().slice(0, 10);
  // período do ranking (feirão, trimestre...): padrão = mês atual
  const de = dataValida(sp.de) ?? inicioMes;
  const ate = dataValida(sp.ate) ?? hojeTxt;
  const periodoMes = de === inicioMes && ate === hojeTxt;
  const inicio6m = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - 5, 1)).toISOString().slice(0, 10);

  const [{ data: ganhos }, { data: perdidos }, { data: etapas }, { data: posicoes }, { data: motivos }, { data: metasCfg }, { count: criadosMes }, { data: ranking }] = await Promise.all([
    supabase.from("cards").select("valor, fechado_em, responsavel:perfis!cards_responsavel_id_fkey(nome)").eq("situacao", "ganho").gte("fechado_em", inicio6m),
    supabase.from("cards").select("motivo_perda").eq("situacao", "perdido").gte("atualizado_em", inicio6m),
    supabase.from("etapas").select("id, nome, ordem, tipo").eq("funil_id", "vendas").order("ordem"),
    supabase.from("card_posicoes").select("etapa_id, card:cards!inner(valor, situacao)").eq("funil_id", "vendas"),
    supabase.from("motivos_perda").select("id, nome"),
    supabase.from("config").select("valor").eq("chave", "metas").maybeSingle(),
    supabase.from("cards").select("id", { count: "exact", head: true }).gte("criado_em", inicioMes),
    supabase.rpc("ranking_vendedores", { p_inicio: de, p_fim: ate }),
  ]);
  const [{ data: unidades }, { data: metaMes }] = await Promise.all([
    supabase.rpc("ranking_unidades", { p_inicio: de, p_fim: ate }),
    supabase.rpc("meta_do_mes", { p_mes: inicioMes.slice(0, 7), p_unidade: eu.unidade_id }).maybeSingle(),
  ]);
  const mm = metaMes as { faturamento_unidade: number | null; faturamento_vendedor: number | null } | null;

  const doMes = (ganhos ?? []).filter((g) => g.fechado_em && g.fechado_em >= inicioMes);
  const totalMes = doMes.reduce((s, g) => s + Number(g.valor ?? 0), 0);
  const base = (metasCfg?.valor ?? {}) as { faturamento_mensal_unidade?: number; faturamento_mensal_vendedor?: number };
  const metas = {
    faturamento_mensal_unidade: Number(mm?.faturamento_unidade ?? base.faturamento_mensal_unidade ?? 0) || undefined,
    faturamento_mensal_vendedor: Number(mm?.faturamento_vendedor ?? base.faturamento_mensal_vendedor ?? 0) || undefined,
  };
  const listaUnidades = (unidades ?? []) as { unidade_id: string; nome: string; vendas: number; total: number | null; meta: number | null; minha: boolean }[];
  const maxUnidade = Math.max(1, ...listaUnidades.map((u) => Number(u.total ?? 0)));
  const fmt = (d: string) => d.split("-").reverse().join("/");

  const meses = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - 5 + i, 1));
    const chave = d.toISOString().slice(0, 7);
    const lista = (ganhos ?? []).filter((g) => g.fechado_em?.startsWith(chave));
    return { rotulo: d.toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" }), total: lista.reduce((s, g) => s + Number(g.valor ?? 0), 0), qtd: lista.length };
  });
  const maxMes = Math.max(1, ...meses.map((m) => m.total));

  const porEtapa = (etapas ?? []).map((e) => {
    const lista = (posicoes ?? []).filter((p) => p.etapa_id === e.id);
    return { ...e, qtd: lista.length, valor: lista.reduce((s, p) => s + Number((p.card as unknown as { valor: number | null }).valor ?? 0), 0) };
  });
  const maxEtapa = Math.max(1, ...porEtapa.map((e) => e.qtd));

  const nomesMotivo = Object.fromEntries((motivos ?? []).map((m) => [m.id, m.nome]));
  const contagem = new Map<string, number>();
  for (const p of perdidos ?? []) contagem.set(p.motivo_perda ?? "sem", (contagem.get(p.motivo_perda ?? "sem") ?? 0) + 1);
  const perdas = [...contagem.entries()].sort((a, b) => b[1] - a[1]);
  const totalPerdas = perdas.reduce((s, [, n]) => s + n, 0);


  return (
    <Conteudo largo>
      <form className="flex flex-wrap items-end gap-3 text-sm" method="get">
        <label className="block"><span className="text-xs font-medium text-slate-500">Rankings de</span>
          <input type="date" name="de" defaultValue={de} className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm" /></label>
        <label className="block"><span className="text-xs font-medium text-slate-500">até</span>
          <input type="date" name="ate" defaultValue={ate} max={hojeTxt} className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm" /></label>
        <button className="rounded-xl bg-forte-700 px-4 py-2 font-semibold text-white shadow-sm hover:bg-forte-600">Ver período</button>
        {!periodoMes && <a href="/relatorios" className="px-2 py-2 font-medium text-forte-600 hover:underline">Voltar para o mês</a>}
        <span className="text-xs text-slate-400">Use para feirão, trimestre ou campanha.</span>
      </form>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador icone="dinheiro" tom="forte" rotulo="Vendido no mês" valor={brl(totalMes)} detalhe={metas.faturamento_mensal_unidade ? `${Math.round((totalMes / metas.faturamento_mensal_unidade) * 100)}% da meta` : `${doMes.length} vendas`} />
        <Indicador icone="vendas" tom="lume" rotulo="Ticket médio" valor={brl(doMes.length ? totalMes / doMes.length : 0)} detalhe="vendas do mês" />
        <Indicador icone="clientes" tom="azul" rotulo="Novos clientes no mês" valor={criadosMes ?? 0} />
        <Indicador icone="propostas" tom="roxo" rotulo="Em negociação" valor={brl(porEtapa.filter((e) => e.tipo === "normal").reduce((s, e) => s + e.valor, 0))} detalhe="funil de vendas aberto" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Cartao titulo="Vendas por mês">
          <div className="flex h-48 items-end gap-3">
            {meses.map((m) => (
              <div key={m.rotulo} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[11px] text-slate-500">{m.total ? `${numero(m.total / 1000, 0)} mil` : ""}</span>
                <div className="w-full rounded-t-md bg-forte-600" style={{ height: `${Math.max(2, (m.total / maxMes) * 150)}px` }} title={`${brl(m.total)} · ${m.qtd} vendas`} />
                <span className="text-xs capitalize text-slate-600">{m.rotulo.replace(".", "")}</span>
              </div>
            ))}
          </div>
        </Cartao>

        <Cartao titulo="Funil de vendas agora">
          <ul className="space-y-2">
            {porEtapa.map((e) => (
              <li key={e.id} className="text-sm">
                <div className="flex justify-between"><span className="text-slate-700">{e.nome}</span><span className="text-slate-500">{e.qtd} · {brl(e.valor)}</span></div>
                <div className="mt-1 h-2 rounded-full bg-slate-100">
                  <div className={`h-2 rounded-full ${e.tipo === "ganho" ? "bg-forte-600" : e.tipo === "perda" ? "bg-slate-400" : "bg-lume-400"}`} style={{ width: `${(e.qtd / maxEtapa) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Cartao>

        <Cartao titulo="Por que perdemos (últimos 6 meses)">
          {perdas.length ? (
            <ul className="space-y-2">
              {perdas.map(([id, n]) => (
                <li key={id} className="flex justify-between text-sm">
                  <span className="text-slate-700">{nomesMotivo[id] ?? "Sem motivo"}</span>
                  <span className="text-slate-500">{n} · {Math.round((n / totalPerdas) * 100)}%</span>
                </li>
              ))}
            </ul>
          ) : <Vazio>Nenhuma perda registrada.</Vazio>}
        </Cartao>

        <Cartao titulo={periodoMes ? "Ranking de vendedores do mês" : `Ranking de vendedores · ${fmt(de)} a ${fmt(ate)}`}>
          {ranking?.length ? (
            <Ranking linhas={ranking as LinhaRanking[]} meta={periodoMes ? metas.faturamento_mensal_vendedor : undefined} agora={hoje.getTime() + 3 * 3600_000} />
          ) : <Vazio>Ninguém da equipe ainda.</Vazio>}
        </Cartao>

        <Cartao titulo={periodoMes ? "Ranking por unidade" : `Ranking por unidade · ${fmt(de)} a ${fmt(ate)}`}>
          {listaUnidades.length ? (
            <ol className="space-y-4">
              {listaUnidades.map((u, i) => {
                const total = Number(u.total ?? 0);
                const meta = periodoMes && u.meta ? Number(u.meta) : 0;
                const pct = meta ? Math.min(100, (total / meta) * 100) : (total / maxUnidade) * 100;
                return (
                  <li key={u.unidade_id}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium text-forte-900">{i + 1}º {u.nome}{u.minha && <span className="ml-1 text-xs font-normal text-lume-600">(sua)</span>}</span>
                      <span className="text-slate-600">{u.vendas} venda{u.vendas === 1 ? "" : "s"}{u.total !== null && <> · <strong className="text-forte-900">{brl(total)}</strong></>}</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-areia-100">
                      <div className={`h-full rounded-full ${meta && total >= meta ? "bg-emerald-500" : "bg-forte-600"}`} style={{ width: `${Math.max(2, pct)}%` }} />
                    </div>
                    {meta > 0 && <p className="mt-1 text-xs text-slate-500">{Math.round((total / meta) * 100)}% da meta de {brl(meta)}</p>}
                  </li>
                );
              })}
            </ol>
          ) : <Vazio>Cadastre as unidades em Configurações.</Vazio>}
        </Cartao>
      </div>
    </Conteudo>
  );
}
