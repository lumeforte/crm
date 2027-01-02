import Link from "next/link";
import { Suspense } from "react";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { agoraDaRequisicao } from "@/lib/tempo";
import { Cabecalho, Campo, Carregando, Cartao, Conteudo, Selecao, SemPermissao, Selo, TabelaSimples, Vazio, botao } from "@/components/ui";
import { FormAcao, BotaoEnviar } from "@/components/form-acao";
import { DIA_MS, brl, data } from "@/lib/formato";
import { CATEGORIAS_MATERIAL } from "@/lib/compras";
import { novaCompraMaterial } from "../actions";
import { AbasCompras } from "../abas";
import { BotoesMaterial } from "./botoes";

export default function PaginaMateriais() {
  return (
    <>
      <Cabecalho titulo="Compras" subtitulo="Compras que não são o kit: estrutura, cabos, ferramentas, frete e prestadores. Ligue à obra para entrar no custo dela." />
      <AbasCompras ativa="/compras/materiais" />
      <Suspense fallback={<Carregando />}><Materiais /></Suspense>
    </>
  );
}

type Linha = {
  id: string; descricao: string; categoria: string; valor: number; comprado_em: string; vencimento: string | null; nf_numero: string | null; recebido_em: string | null;
  fornecedor: { nome: string } | null; card: { id: string; numero: number; cliente: { nome: string } | null } | null;
};

async function Materiais() {
  const eu = await usuarioAtual();
  if (!eu.permissoes.includes("compras.gerenciar") && !eu.permissoes.includes("financeiro.ver")) return <Conteudo><SemPermissao /></Conteudo>;
  const pode = eu.permissoes.includes("compras.gerenciar") && !eu.permissoes.includes("somente.leitura");
  const agora = await agoraDaRequisicao();
  const desde = new Date(agora - 90 * DIA_MS).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const hoje = new Date(agora).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const supabase = await supabaseServer();
  const [{ data: bruto }, { data: fornecedores }, { data: obras }] = await Promise.all([
    supabase.from("compras_materiais")
      .select("id, descricao, categoria, valor, comprado_em, vencimento, nf_numero, recebido_em, fornecedor:fornecedores(nome), card:cards(id, numero, cliente:clientes(nome))")
      .gte("comprado_em", desde).order("comprado_em", { ascending: false }).order("criado_em", { ascending: false }),
    supabase.from("fornecedores").select("id, nome").eq("ativo", true).order("nome"),
    supabase.from("cards").select("id, numero, cliente:clientes(nome)").eq("situacao", "ganho").order("fechado_em", { ascending: false }).limit(200),
  ]);
  const linhas = (bruto ?? []) as unknown as Linha[];
  const total = linhas.reduce((s, l) => s + Number(l.valor), 0);
  const opcoesObra = ((obras ?? []) as unknown as { id: string; numero: number; cliente: { nome: string } | null }[])
    .map((o) => [o.id, `#${o.numero} · ${o.cliente?.nome ?? "Cliente"}`] as [string, string]);
  const rotulo = Object.fromEntries(CATEGORIAS_MATERIAL);

  return (
    <Conteudo largo>
      {pode && (
        <Cartao titulo="Registrar compra">
          <FormAcao acao={novaCompraMaterial} limpar className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Campo rotulo="O que foi comprado" nome="descricao" obrigatorio className="sm:col-span-2" />
              <Selecao rotulo="Tipo" nome="categoria" opcoes={CATEGORIAS_MATERIAL} />
              <Campo rotulo="Valor (R$)" nome="valor" obrigatorio />
              <Selecao rotulo="Fornecedor" nome="fornecedor_id" opcoes={(fornecedores ?? []).map((f) => [f.id, f.nome] as [string, string])} vazio="—" />
              <Selecao rotulo="Obra (cliente)" nome="card_id" opcoes={opcoesObra} vazio="Estoque / uso geral" />
              <Campo rotulo="Data da compra" nome="comprado_em" tipo="date" valor={hoje} />
              <Campo rotulo="Vencimento" nome="vencimento" tipo="date" ajuda="Preenchido, entra em Contas a pagar." />
              <Campo rotulo="Nº da nota fiscal" nome="nf_numero" />
            </div>
            <div className="flex justify-end"><BotaoEnviar className={botao.primario}>Registrar compra</BotaoEnviar></div>
          </FormAcao>
        </Cartao>
      )}
      <Cartao titulo="Últimos 90 dias" acoes={<span className="text-sm font-semibold text-forte-900">{brl(total)}</span>}>
        {linhas.length ? (
          <TabelaSimples cabecalho={["Data", "Compra", "Tipo", "Fornecedor", "Obra", "Valor", "Situação", ""]}
            linhas={linhas.map((l) => [
              data(l.comprado_em),
              <span key="d" className="font-medium text-forte-900">{l.descricao}{l.nf_numero ? <span className="block text-xs font-normal text-slate-400">NF {l.nf_numero}</span> : null}</span>,
              rotulo[l.categoria] ?? l.categoria,
              l.fornecedor?.nome ?? "—",
              l.card ? <Link key="o" href={`/cards/${l.card.id}`} className="hover:underline">#{l.card.numero} · {l.card.cliente?.nome}</Link> : "Estoque",
              brl(l.valor, 2),
              l.recebido_em ? <Selo key="s" cor="bg-emerald-50 text-emerald-700">Recebido {data(l.recebido_em)}</Selo> : <Selo key="s" cor="bg-amber-50 text-amber-800">A receber</Selo>,
              pode ? <BotoesMaterial key="b" id={l.id} recebido={!!l.recebido_em} /> : "",
            ])} />
        ) : <Vazio>Nenhuma compra de material nos últimos 90 dias.</Vazio>}
      </Cartao>
    </Conteudo>
  );
}
