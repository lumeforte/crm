import { Suspense } from "react";
import { supabaseServer } from "@/lib/supabase/server";
import { configSupabase } from "@/lib/supabase/config";
import { usuarioAtual } from "@/lib/auth";
import { agoraDaRequisicao } from "@/lib/tempo";
import { Cabecalho, Carregando, Conteudo, Indicador, SemPermissao } from "@/components/ui";
import { DIA_MS, numero } from "@/lib/formato";
import type { StatusCompra } from "@/lib/compras";
import { AbasCompras } from "./abas";
import { QuadroCompras, type PedidoQuadro } from "./quadro";

export default function PaginaCompras() {
  return (
    <>
      <Cabecalho titulo="Compras" subtitulo="Cada venda fechada entra aqui sozinha. Leve o kit da cotação até a entrega na obra." />
      <AbasCompras ativa="/compras" />
      <Suspense fallback={<Carregando texto="Carregando as compras…" />}><Quadro /></Suspense>
    </>
  );
}

type Linha = {
  id: string; status: StatusCompra; status_em: string; kwp: number | null; valor: number | null; fornecedor_id: string | null;
  pedido_em: string | null; pedido_numero: string | null; vencimento: string | null; nf_numero: string | null; faturado_em: string | null;
  despachado_em: string | null; transportadora: string | null; rastreio: string | null; previsao_entrega: string | null; recebido_em: string | null;
  fornecedor: { nome: string } | null;
  card: { id: string; numero: number; fechado_em: string | null; potencia_kwp: number | null; cliente: { nome: string } | null; unidade: { nome: string } | null } | null;
};

async function Quadro() {
  const eu = await usuarioAtual();
  const pode = eu.permissoes.includes("compras.gerenciar");
  if (!pode && !eu.permissoes.includes("financeiro.ver")) return <Conteudo><SemPermissao /></Conteudo>;
  const agora = await agoraDaRequisicao();
  const dia = (ms: number) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const supabase = await supabaseServer();

  const [{ data: linhas }, { data: fornecedores }, { data: faturados }] = await Promise.all([
    supabase.from("pedidos_kit")
      .select(`id, status, status_em, kwp, valor, fornecedor_id, pedido_em, pedido_numero, vencimento, nf_numero, faturado_em,
        despachado_em, transportadora, rastreio, previsao_entrega, recebido_em, fornecedor:fornecedores(nome),
        card:cards(id, numero, fechado_em, potencia_kwp, cliente:clientes(nome), unidade:unidades(nome))`)
      .neq("status", "arquivado")
      .or(`status.neq.recebido,recebido_em.gte.${dia(agora - 30 * DIA_MS)}`)
      .order("status_em"),
    supabase.from("fornecedores").select("id, nome, tipo").eq("ativo", true).order("nome"),
    supabase.from("pedidos_kit").select("faturado_em, card:cards(fechado_em)").gte("faturado_em", dia(agora - 60 * DIA_MS)),
  ]);

  const pedidos: PedidoQuadro[] = ((linhas ?? []) as unknown as Linha[]).map((l) => ({
    id: l.id, status: l.status, statusEm: l.status_em, cardId: l.card?.id ?? "", numero: l.card?.numero ?? 0,
    cliente: l.card?.cliente?.nome ?? "Cliente", unidade: l.card?.unidade?.nome ?? null,
    kwp: l.kwp ?? l.card?.potencia_kwp ?? null, fornecedor: l.fornecedor?.nome ?? null, valor: l.valor,
    fechadoEm: l.card?.fechado_em ?? null, previsao: l.previsao_entrega, recebidoEm: l.recebido_em,
    valores: {
      fornecedor_id: l.fornecedor_id, valor: l.valor, pedido_em: l.pedido_em, pedido_numero: l.pedido_numero, vencimento: l.vencimento,
      nf_numero: l.nf_numero, faturado_em: l.faturado_em, despachado_em: l.despachado_em, transportadora: l.transportadora,
      rastreio: l.rastreio, previsao_entrega: l.previsao_entrega, recebido_em: l.recebido_em,
    },
  }));

  const fila = pedidos.filter((p) => p.status === "a_comprar" || p.status === "cotando");
  const maisAntigo = fila.reduce((m, p) => Math.max(m, p.fechadoEm ? Math.floor((agora - Date.parse(`${p.fechadoEm}T12:00:00`)) / DIA_MS) : 0), 0);
  const prazos = ((faturados ?? []) as unknown as { faturado_em: string; card: { fechado_em: string | null } | null }[])
    .filter((f) => f.card?.fechado_em)
    .map((f) => (Date.parse(f.faturado_em) - Date.parse(f.card!.fechado_em!)) / DIA_MS);
  const media = prazos.length ? Math.round(prazos.reduce((a, b) => a + b, 0) / prazos.length) : null;
  const transito = pedidos.filter((p) => p.status === "em_transito");
  const atrasados = transito.filter((p) => p.previsao && Date.parse(`${p.previsao}T23:59:59`) < agora).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid grid-cols-2 gap-3 px-6 pb-6 sm:gap-5 md:px-10 xl:grid-cols-4">
        <Indicador icone="caixa" tom="forte" rotulo="Na fila para comprar" valor={fila.length} detalhe="a comprar ou em cotação" />
        <Indicador icone="alerta" tom="lume" rotulo="Mais antigo na fila" valor={`${maisAntigo} ${maisAntigo === 1 ? "dia" : "dias"}`}
          detalhe="desde a venda" alerta={maisAntigo >= 7} />
        <Indicador icone="calendario" tom="azul" rotulo="Venda → faturamento" valor={media === null ? "—" : `${numero(media)} dias`} detalhe="média dos últimos 60 dias" />
        <Indicador icone="seta" tom="roxo" rotulo="Em trânsito" valor={transito.length}
          detalhe={atrasados ? `${atrasados} com entrega atrasada` : "nenhum atrasado"} alerta={atrasados > 0} />
      </div>
      <QuadroCompras pedidos={pedidos} fornecedores={fornecedores ?? []} agora={agora}
        somenteLeitura={!pode || eu.permissoes.includes("somente.leitura")}
        supabaseUrl={configSupabase().url} supabaseChave={configSupabase().chave} />
    </div>
  );
}
