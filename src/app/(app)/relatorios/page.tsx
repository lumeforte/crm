import { Suspense } from "react";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { Cabecalho, Conteudo, Cartao, Carregando, Indicador, Vazio, SemPermissao } from "@/components/ui";
import { brl, numero } from "@/lib/formato";
import { agoraDaRequisicao } from "@/lib/tempo";

export default function PaginaRelatorios() {
  return (
    <>
      <Cabecalho titulo="Relatórios" subtitulo="Vendas pela data real de fechamento, funil de vendas e motivos de perda." />
      <Suspense fallback={<Carregando />}><Relatorios /></Suspense>
    </>
  );
}

async function Relatorios() {
  const eu = await usuarioAtual();
  if (!eu.permissoes.includes("relatorios.ver")) return <Conteudo><SemPermissao /></Conteudo>;
  const supabase = await supabaseServer();
  const hoje = new Date((await agoraDaRequisicao()) - 3 * 3600_000);
  const inicioMes = `${hoje.toISOString().slice(0, 7)}-01`;
  const inicio6m = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - 5, 1)).toISOString().slice(0, 10);

  const [{ data: ganhos }, { data: perdidos }, { data: etapas }, { data: posicoes }, { data: motivos }, { data: metasCfg }, { count: criadosMes }] = await Promise.all([
    supabase.from("cards").select("valor, fechado_em, responsavel:perfis!cards_responsavel_id_fkey(nome)").eq("situacao", "ganho").gte("fechado_em", inicio6m),
    supabase.from("cards").select("motivo_perda").eq("situacao", "perdido").gte("atualizado_em", inicio6m),
    supabase.from("etapas").select("id, nome, ordem, tipo").eq("funil_id", "vendas").order("ordem"),
    supabase.from("card_posicoes").select("etapa_id, card:cards!inner(valor, situacao)").eq("funil_id", "vendas"),
    supabase.from("motivos_perda").select("id, nome"),
    supabase.from("config").select("valor").eq("chave", "metas").maybeSingle(),
    supabase.from("cards").select("id", { count: "exact", head: true }).gte("criado_em", inicioMes),
  ]);

  const doMes = (ganhos ?? []).filter((g) => g.fechado_em && g.fechado_em >= inicioMes);
  const totalMes = doMes.reduce((s, g) => s + Number(g.valor ?? 0), 0);
  const metas = (metasCfg?.valor ?? {}) as { faturamento_mensal_unidade?: number };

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

  const porVendedor = new Map<string, number>();
  for (const g of doMes) {
    const nome = (g.responsavel as unknown as { nome: string } | null)?.nome ?? "—";
    porVendedor.set(nome, (porVendedor.get(nome) ?? 0) + Number(g.valor ?? 0));
  }

  return (
    <Conteudo largo>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

        <Cartao titulo="Vendas do mês por vendedor">
          {porVendedor.size ? (
            <ul className="space-y-2">
              {[...porVendedor.entries()].sort((a, b) => b[1] - a[1]).map(([nome, v]) => (
                <li key={nome} className="flex justify-between text-sm"><span className="text-slate-700">{nome}</span><span className="font-medium text-forte-900">{brl(v)}</span></li>
              ))}
            </ul>
          ) : <Vazio>Nenhuma venda fechada neste mês.</Vazio>}
        </Cartao>
      </div>
    </Conteudo>
  );
}
