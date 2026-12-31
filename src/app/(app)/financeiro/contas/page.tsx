import { Suspense } from "react";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { agoraDaRequisicao } from "@/lib/tempo";
import { Cabecalho, Conteudo, Cartao, Carregando, Campo, Selecao, Indicador, SemPermissao, TabelaSimples, Vazio, botao } from "@/components/ui";
import { FormAcao, BotaoEnviar } from "@/components/form-acao";
import { brl, data } from "@/lib/formato";
import { novaConta, novaContaFixa } from "./actions";
import { BotaoPagar, BotaoExcluirConta, BotaoFixa, BotaoGerarFixas } from "./botoes";

const CATEGORIAS: [string, string][] = [
  ["aluguel", "Aluguel"], ["salarios", "Salários e encargos"], ["impostos", "Impostos"], ["marketing", "Marketing e anúncios"],
  ["veiculos", "Veículos e combustível"], ["fornecedores", "Fornecedores"], ["servicos", "Internet, telefone, sistemas"], ["outros", "Outros"],
];
const ROTULO = Object.fromEntries(CATEGORIAS);
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export default function PaginaContas(props: PageProps<"/financeiro/contas">) {
  return (
    <>
      <Cabecalho voltar="/financeiro" titulo="Contas a pagar" subtitulo="Contas da empresa (aluguel, salários, impostos…) e custos das obras, num lugar só." />
      <Suspense fallback={<Carregando />}><Contas searchParams={props.searchParams} /></Suspense>
    </>
  );
}

async function Contas({ searchParams }: { searchParams: PageProps<"/financeiro/contas">["searchParams"] }) {
  const eu = await usuarioAtual();
  if (!eu.permissoes.includes("financeiro.ver")) return <Conteudo><SemPermissao /></Conteudo>;
  const hoje = new Date((await agoraDaRequisicao()) - 3 * 3600_000).toISOString().slice(0, 10);
  const pedido = String((await searchParams).mes ?? "");
  const mes = /^\d{4}-\d{2}$/.test(pedido) ? pedido : hoje.slice(0, 7);
  const [ano, m] = mes.split("-").map(Number);
  const inicio = `${mes}-01`;
  const fim = new Date(Date.UTC(ano, m, 0)).toISOString().slice(0, 10);
  const anterior = new Date(Date.UTC(ano, m - 2, 1)).toISOString().slice(0, 7);
  const proximo = new Date(Date.UTC(ano, m, 1)).toISOString().slice(0, 7);

  const supabase = await supabaseServer();
  const [{ data: contas }, { data: custos }, { data: fixas }, { data: fornecedores }, { data: unidades }] = await Promise.all([
    supabase.from("contas_pagar").select("id, descricao, categoria, valor, vencimento, pago_em, fixa_id, fornecedor:fornecedores(nome), unidade:unidades(nome)")
      .gte("vencimento", inicio).lte("vencimento", fim).order("vencimento"),
    supabase.from("custos_obra").select("id, descricao, categoria, valor, data, pago, card:cards(id, numero, cliente:clientes(nome))")
      .gte("data", inicio).lte("data", fim).eq("pago", false).order("data"),
    supabase.from("contas_fixas").select("id, descricao, categoria, valor, dia_vencimento, ativo").order("dia_vencimento"),
    supabase.from("fornecedores").select("id, nome").eq("ativo", true).order("nome"),
    supabase.from("unidades").select("id, nome").order("nome"),
  ]);
  const lista = contas ?? [];
  const aPagar = lista.filter((c) => !c.pago_em).reduce((s, c) => s + Number(c.valor), 0);
  const pagas = lista.filter((c) => c.pago_em).reduce((s, c) => s + Number(c.valor), 0);
  const vencidas = lista.filter((c) => !c.pago_em && c.vencimento < hoje);
  const obrasAPagar = (custos ?? []).reduce((s, c) => s + Number(c.valor), 0);
  const faltamFixas = (fixas ?? []).some((f) => f.ativo) && !lista.some((c) => c.fixa_id);
  const opForn = (fornecedores ?? []).map((f) => [f.id, f.nome] as [string, string]);
  const opUni = (unidades ?? []).map((u) => [u.id, u.nome] as [string, string]);

  return (
    <Conteudo largo>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={`/financeiro/contas?mes=${anterior}`} className={botao.secundario}>←</Link>
          <span className="min-w-40 text-center text-lg font-semibold text-forte-900">{MESES[m - 1][0].toUpperCase() + MESES[m - 1].slice(1)} de {ano}</span>
          <Link href={`/financeiro/contas?mes=${proximo}`} className={botao.secundario}>→</Link>
        </div>
        {(fixas ?? []).some((f) => f.ativo) && <BotaoGerarFixas mes={mes} />}
      </div>
      {faltamFixas && <p className="rounded-xl bg-lume-50 px-4 py-3 text-sm text-lume-600 ring-1 ring-lume-100">As contas fixas deste mês ainda não foram lançadas. Clique em “Lançar contas fixas do mês”.</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador rotulo="A pagar no mês" valor={brl(aPagar)} icone="dinheiro" tom="lume" />
        <Indicador rotulo="Vencidas" valor={String(vencidas.length)} detalhe={vencidas.length ? brl(vencidas.reduce((s, c) => s + Number(c.valor), 0)) : "nenhuma"} icone="alerta" alerta={vencidas.length > 0} />
        <Indicador rotulo="Já pago" valor={brl(pagas)} icone="dinheiro" />
        <Indicador rotulo="Custos de obra a pagar" valor={brl(obrasAPagar)} detalhe={`${custos?.length ?? 0} lançamento(s)`} icone="caixa" />
      </div>

      <Cartao titulo="Contas do mês">
        {lista.length ? (
          <TabelaSimples cabecalho={["Vencimento", "Conta", "Categoria", "Fornecedor", "Unidade", "Valor", "", ""]}
            linhas={lista.map((c) => [
              <span key="v" className={!c.pago_em && c.vencimento < hoje ? "font-semibold text-rose-700" : ""}>{data(c.vencimento)}</span>,
              <span key="d" className="font-medium text-forte-900">{c.descricao}{c.fixa_id && <span className="ml-1.5 rounded bg-areia-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">fixa</span>}</span>,
              ROTULO[c.categoria] ?? c.categoria,
              (c.fornecedor as unknown as { nome: string } | null)?.nome ?? "—",
              (c.unidade as unknown as { nome: string } | null)?.nome ?? "—",
              <span key="r" className="font-medium">{brl(Number(c.valor), 2)}</span>,
              <BotaoPagar key="p" id={c.id} pago={!!c.pago_em} />,
              <BotaoExcluirConta key="x" id={c.id} />,
            ])} />
        ) : <Vazio>Nenhuma conta neste mês.</Vazio>}
      </Cartao>

      {(custos ?? []).length > 0 && (
        <Cartao titulo="Custos de obra ainda não pagos">
          <TabelaSimples cabecalho={["Data", "Obra", "Descrição", "Valor", ""]}
            linhas={(custos ?? []).map((c) => {
              const card = c.card as unknown as { id: string; numero: number; cliente: { nome: string } };
              return [data(c.data), `${card.cliente.nome} #${card.numero}`, c.descricao ?? c.categoria, brl(Number(c.valor), 2),
                <Link key="l" href={`/financeiro/obra/${card.id}`} className={botao.link}>Abrir →</Link>];
            })} />
        </Cartao>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Cartao titulo="Lançar conta avulsa">
          <FormAcao acao={novaConta} limpar className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo rotulo="Descrição" nome="descricao" obrigatorio className="sm:col-span-2" />
              <Campo rotulo="Valor (R$)" nome="valor" obrigatorio />
              <Campo rotulo="Vencimento" nome="vencimento" tipo="date" obrigatorio />
              <Selecao rotulo="Categoria" nome="categoria" opcoes={CATEGORIAS} valor="outros" />
              <Selecao rotulo="Fornecedor" nome="fornecedor_id" opcoes={opForn} vazio="—" />
              <Selecao rotulo="Unidade" nome="unidade_id" opcoes={opUni} vazio="Empresa toda" />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="pago" /> Já está paga</label>
            <div className="flex justify-end"><BotaoEnviar className={botao.primario}>Lançar</BotaoEnviar></div>
          </FormAcao>
        </Cartao>

        <Cartao titulo="Contas fixas (todo mês)">
          {(fixas ?? []).length > 0 && (
            <ul className="mb-5 divide-y divide-slate-100 text-sm">
              {(fixas ?? []).map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 py-2">
                  <span><span className="font-medium text-forte-900">{f.descricao}</span> <span className="text-slate-500">· dia {f.dia_vencimento} · {ROTULO[f.categoria] ?? f.categoria}</span></span>
                  <span className="flex items-center gap-3"><strong>{brl(Number(f.valor), 2)}</strong><BotaoFixa id={f.id} ativo={f.ativo} /></span>
                </li>
              ))}
            </ul>
          )}
          <FormAcao acao={novaContaFixa} limpar className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Campo rotulo="Descrição" nome="descricao" obrigatorio className="sm:col-span-3" />
              <Campo rotulo="Valor (R$)" nome="valor" obrigatorio />
              <Campo rotulo="Dia do vencimento" nome="dia_vencimento" tipo="number" obrigatorio />
              <Selecao rotulo="Categoria" nome="categoria" opcoes={CATEGORIAS} valor="aluguel" />
              <Selecao rotulo="Fornecedor" nome="fornecedor_id" opcoes={opForn} vazio="—" />
              <Selecao rotulo="Unidade" nome="unidade_id" opcoes={opUni} vazio="Empresa toda" className="sm:col-span-2" />
            </div>
            <div className="flex justify-end"><BotaoEnviar className={botao.secundario}>Cadastrar conta fixa</BotaoEnviar></div>
          </FormAcao>
        </Cartao>
      </div>
    </Conteudo>
  );
}
