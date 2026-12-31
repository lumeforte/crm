import { Suspense } from "react";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { agoraDaRequisicao } from "@/lib/tempo";
import { Cabecalho, Conteudo, Cartao, Carregando, Indicador, TabelaSimples, Vazio, botao, estiloCampo } from "@/components/ui";
import { FormAcao, BotaoEnviar } from "@/components/form-acao";
import { brl, data, numero, paraCampo } from "@/lib/formato";
import { salvarComissoes } from "./actions";

export default function PaginaFinanceiro(props: PageProps<"/financeiro">) {
  return (
    <>
      <Cabecalho titulo="Financeiro" subtitulo="Margem de cada obra vendida e comissões da equipe." />
      <Suspense fallback={<Carregando />}><Financeiro searchParams={props.searchParams} /></Suspense>
    </>
  );
}

type Obra = { card_id: string; numero: number; cliente: string; vendedor: string | null; fechado_em: string; valor: number; custos: number; comissao: number; margem: number; margem_pct: number | null; custos_lancados: number };
type Comissao = { perfil_id: string; nome: string; vendas: number; total: number; pct: number; comissao: number };

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

async function Financeiro({ searchParams }: { searchParams: PageProps<"/financeiro">["searchParams"] }) {
  const eu = await usuarioAtual();
  const pode = eu.permissoes.includes("financeiro.ver");
  const agora = new Date(await agoraDaRequisicao() - 3 * 3_600_000); // horário de Brasília
  const pedido = String((await searchParams).mes ?? "");
  const mes = /^\d{4}-\d{2}$/.test(pedido) ? pedido : agora.toISOString().slice(0, 7);
  const [ano, m] = mes.split("-").map(Number);
  const inicio = `${mes}-01`;
  const fim = new Date(Date.UTC(ano, m, 0)).toISOString().slice(0, 10);
  const anterior = new Date(Date.UTC(ano, m - 2, 1)).toISOString().slice(0, 7);
  const proximo = new Date(Date.UTC(ano, m, 1)).toISOString().slice(0, 7);

  const supabase = await supabaseServer();
  const [{ data: obrasD }, { data: comD }, { data: cfg }, { data: equipe }, { data: pcts }] = await Promise.all([
    pode ? supabase.rpc("margem_obras", { p_inicio: inicio, p_fim: fim }) : Promise.resolve({ data: [] }),
    supabase.rpc("comissoes_periodo", { p_inicio: inicio, p_fim: fim }),
    supabase.from("config").select("valor").eq("chave", "comissoes").maybeSingle(),
    pode ? supabase.from("perfis").select("id, nome").eq("ativo", true).in("papel", ["vendedor", "gestor", "admin", "sdr"]).order("nome") : Promise.resolve({ data: [] }),
    supabase.from("comissao_percentuais").select("perfil_id, pct"),
  ]);
  const obras = (obrasD ?? []) as Obra[];
  const comissoes = (comD ?? []) as Comissao[];
  const padrao = Number((cfg?.valor as { padrao_pct?: number } | null)?.padrao_pct ?? 3);
  const pctDe = new Map((pcts ?? []).map((p) => [p.perfil_id, Number(p.pct)]));

  const soma = (k: keyof Obra) => obras.reduce((a, o) => a + Number(o[k] ?? 0), 0);
  const fat = soma("valor"), custos = soma("custos"), com = soma("comissao"), margem = soma("margem");
  const semCusto = obras.filter((o) => o.custos_lancados === 0).length;

  return (
    <Conteudo largo>
      <div className="flex items-center gap-2">
        <Link href={`/financeiro?mes=${anterior}`} className={botao.secundario}>←</Link>
        <span className="min-w-40 text-center text-lg font-semibold text-forte-900">{MESES[m - 1][0].toUpperCase() + MESES[m - 1].slice(1)} de {ano}</span>
        <Link href={`/financeiro?mes=${proximo}`} className={botao.secundario}>→</Link>
        {pode && <Link href={`/financeiro/contas?mes=${mes}`} className={`${botao.destaque} ml-auto`}>Contas a pagar</Link>}
      </div>

      {pode && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Indicador rotulo="Vendido no mês" valor={brl(fat)} detalhe={`${obras.length} obra${obras.length === 1 ? "" : "s"}`} icone="dinheiro" />
            <Indicador rotulo="Custos lançados" valor={brl(custos)} detalhe={semCusto ? `${semCusto} obra${semCusto === 1 ? "" : "s"} sem custo lançado` : "todas com custo"} icone="caixa" tom="lume" alerta={semCusto > 0} />
            <Indicador rotulo="Comissões" valor={brl(com)} icone="equipe" />
            <Indicador rotulo="Margem" valor={brl(margem)} detalhe={fat ? `${numero((margem / fat) * 100, 1)}% do vendido` : undefined} icone="relatorios" alerta={fat > 0 && margem / fat < 0.15} />
          </div>

          <Cartao titulo="Margem por obra">
            {obras.length ? (
              <TabelaSimples cabecalho={["Obra", "Vendedor", "Venda", "Valor", "Custos", "Comissão", "Margem", ""]}
                linhas={obras.map((o) => [
                  <span key="c"><span className="font-medium text-forte-900">{o.cliente}</span> <span className="text-slate-400">#{o.numero}</span></span>,
                  o.vendedor ?? "—", data(o.fechado_em), brl(o.valor),
                  o.custos_lancados ? brl(o.custos) : <span key="s" className="text-lume-600">sem custo</span>,
                  brl(o.comissao),
                  <span key="m" className={o.margem_pct !== null && o.margem_pct < 15 ? "font-medium text-rose-700" : "font-medium text-emerald-700"}>
                    {brl(o.margem)}{o.margem_pct !== null && ` · ${numero(o.margem_pct, 1)}%`}
                  </span>,
                  <Link key="l" href={`/financeiro/obra/${o.card_id}`} className={botao.link}>Custos →</Link>,
                ])} />
            ) : <Vazio>Nenhuma venda fechada neste mês.</Vazio>}
          </Cartao>
        </>
      )}

      <div className={pode ? "grid gap-6 xl:grid-cols-[1.4fr_1fr]" : ""}>
        <Cartao titulo={pode ? "Comissões do mês" : "Minha comissão do mês"}>
          {comissoes.length ? (
            <TabelaSimples cabecalho={["Vendedor", "Vendas", "Total vendido", "%", "Comissão"]}
              linhas={comissoes.map((c) => [
                <span key="n" className="font-medium text-forte-900">{c.nome}</span>, c.vendas, brl(c.total), `${numero(Number(c.pct), 1)}%`,
                <span key="v" className="font-semibold text-forte-900">{brl(c.comissao, 2)}</span>,
              ])} />
          ) : <Vazio>Nenhuma venda fechada neste mês.</Vazio>}
        </Cartao>

        {pode && (
          <Cartao titulo="Percentual de comissão">
            <FormAcao acao={salvarComissoes} className="space-y-4">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Padrão para todos (%)</span>
                <input name="padrao_pct" defaultValue={paraCampo(padrao)} inputMode="decimal" className={estiloCampo} />
              </label>
              <div className="space-y-2">
                <p className="text-xs text-slate-500">Diferente do padrão? Preencha só para quem tem outro percentual.</p>
                {(equipe ?? []).map((p) => (
                  <label key={p.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-slate-700">{p.nome}</span>
                    <input name={`pct_${p.id}`} defaultValue={pctDe.has(p.id) ? paraCampo(pctDe.get(p.id)!) : ""} placeholder={`${numero(padrao, 1)}%`}
                      inputMode="decimal" className={`${estiloCampo} mt-0 w-24 text-right`} />
                  </label>
                ))}
              </div>
              <div className="flex justify-end"><BotaoEnviar className={botao.primario}>Salvar</BotaoEnviar></div>
            </FormAcao>
          </Cartao>
        )}
      </div>
      <p className="text-xs text-slate-500">Margem = valor da venda − custos lançados − comissão. Lance os custos de cada obra (kit, estrutura, mão de obra, frete…) para a margem ficar real.</p>
    </Conteudo>
  );
}
