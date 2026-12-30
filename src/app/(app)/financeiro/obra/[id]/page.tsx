import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { Cabecalho, Conteudo, Cartao, Carregando, Campo, Selecao, SemPermissao, TabelaSimples, Vazio, Indicador, botao } from "@/components/ui";
import { FormAcao, BotaoEnviar } from "@/components/form-acao";
import { brl, data, numero } from "@/lib/formato";
import { lancarCusto } from "../../actions";
import { BotaoPago, BotaoExcluirCusto } from "../../botoes";

const CATEGORIAS: [string, string][] = [
  ["kit", "Kit (placas e inversor)"], ["estrutura", "Estrutura"], ["mao_de_obra", "Mão de obra"], ["eletrica", "Material elétrico"],
  ["frete", "Frete"], ["projeto", "Projeto e homologação"], ["impostos", "Impostos"], ["outros", "Outros"],
];
const ROTULO = Object.fromEntries(CATEGORIAS);

export default function PaginaObra(props: PageProps<"/financeiro/obra/[id]">) {
  return <Suspense fallback={<Carregando />}><Obra params={props.params} /></Suspense>;
}

async function Obra({ params }: { params: PageProps<"/financeiro/obra/[id]">["params"] }) {
  const { id } = await params;
  const eu = await usuarioAtual();
  if (!eu.permissoes.includes("financeiro.ver") && !eu.permissoes.includes("compras.gerenciar")) return <Conteudo><SemPermissao /></Conteudo>;
  const supabase = await supabaseServer();
  const [{ data: card }, { data: custos }, { data: fornecedores }] = await Promise.all([
    supabase.from("cards").select("id, numero, valor, fechado_em, cliente:clientes(nome)").eq("id", id).maybeSingle(),
    supabase.from("custos_obra").select("id, categoria, descricao, valor, data, pago, fornecedor:fornecedores(nome)").eq("card_id", id).order("data", { ascending: false }),
    supabase.from("fornecedores").select("id, nome").eq("ativo", true).order("nome"),
  ]);
  if (!card) notFound();
  const cliente = (card.cliente as unknown as { nome: string }).nome;
  const total = (custos ?? []).reduce((a, c) => a + Number(c.valor), 0);
  const aPagar = (custos ?? []).filter((c) => !c.pago).reduce((a, c) => a + Number(c.valor), 0);
  const valor = Number(card.valor ?? 0);

  return (
    <>
      <Cabecalho voltar="/financeiro" titulo={<span>{cliente} <span className="text-base font-normal text-slate-400">#{card.numero}</span></span>}
        subtitulo={card.fechado_em ? `Venda em ${data(card.fechado_em)}` : "Venda ainda não fechada"}
        acoes={<Link href={`/cards/${card.id}`} className={botao.secundario}>Abrir cliente</Link>} />
      <Conteudo largo>
        <div className="grid gap-4 sm:grid-cols-3">
          <Indicador rotulo="Valor da venda" valor={brl(valor)} icone="dinheiro" />
          <Indicador rotulo="Custos" valor={brl(total)} detalhe={aPagar ? `${brl(aPagar)} a pagar` : "tudo pago"} icone="caixa" tom="lume" />
          <Indicador rotulo="Sobra (antes da comissão)" valor={brl(valor - total)} detalhe={valor ? `${numero(((valor - total) / valor) * 100, 1)}%` : undefined} icone="relatorios" alerta={valor > 0 && (valor - total) / valor < 0.2} />
        </div>
        <div className="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
          <Cartao titulo="Lançar custo">
            <FormAcao acao={lancarCusto.bind(null, card.id)} limpar className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Selecao rotulo="Categoria" nome="categoria" opcoes={CATEGORIAS} valor="kit" />
                <Campo rotulo="Valor (R$)" nome="valor" obrigatorio />
                <Campo rotulo="Descrição" nome="descricao" className="sm:col-span-2" />
                <Selecao rotulo="Fornecedor" nome="fornecedor_id" opcoes={(fornecedores ?? []).map((f) => [f.id, f.nome])} vazio="—" />
                <Campo rotulo="Data" nome="data" tipo="date" />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="pago" /> Já está pago</label>
              <div className="flex justify-end"><BotaoEnviar className={botao.primario}>Lançar</BotaoEnviar></div>
            </FormAcao>
          </Cartao>
          <Cartao titulo="Custos lançados">
            {custos?.length ? (
              <TabelaSimples cabecalho={["Data", "Categoria", "Descrição", "Fornecedor", "Valor", "", ""]}
                linhas={custos.map((c) => [
                  data(c.data), ROTULO[c.categoria] ?? c.categoria, c.descricao ?? "—",
                  (c.fornecedor as unknown as { nome: string } | null)?.nome ?? "—",
                  <span key="v" className="font-medium">{brl(Number(c.valor), 2)}</span>,
                  <BotaoPago key="p" id={c.id} pago={c.pago} />, <BotaoExcluirCusto key="x" id={c.id} />,
                ])} />
            ) : <Vazio>Nenhum custo lançado nesta obra.</Vazio>}
          </Cartao>
        </div>
      </Conteudo>
    </>
  );
}
