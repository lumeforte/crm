import Link from "next/link";
import { Suspense } from "react";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { agoraDaRequisicao } from "@/lib/tempo";
import { Cabecalho, Carregando, Cartao, Conteudo, Indicador, SemPermissao, Selo, TabelaSimples, Vazio } from "@/components/ui";
import { DIA_MS, data } from "@/lib/formato";
import { COR_COMPRA, ROTULO_COMPRA } from "@/lib/compras";
import { AbasCompras } from "../abas";

export default function PaginaLogistica() {
  return (
    <>
      <Cabecalho titulo="Compras" subtitulo="Kits faturados, a caminho e entregues: nota fiscal, transportadora e previsão de chegada." />
      <AbasCompras ativa="/compras/logistica" />
      <Suspense fallback={<Carregando />}><Logistica /></Suspense>
    </>
  );
}

type Linha = {
  id: string; status: string; nf_numero: string | null; faturado_em: string | null; despachado_em: string | null; transportadora: string | null;
  rastreio: string | null; previsao_entrega: string | null; recebido_em: string | null;
  fornecedor: { nome: string } | null; card: { numero: number; cliente: { nome: string } | null; unidade: { nome: string } | null } | null;
};

async function Logistica() {
  const eu = await usuarioAtual();
  if (!eu.permissoes.includes("compras.gerenciar") && !eu.permissoes.includes("financeiro.ver")) return <Conteudo><SemPermissao /></Conteudo>;
  const agora = await agoraDaRequisicao();
  const lim = new Date(agora - 30 * DIA_MS).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const supabase = await supabaseServer();
  const { data: bruto } = await supabase.from("pedidos_kit")
    .select(`id, status, nf_numero, faturado_em, despachado_em, transportadora, rastreio, previsao_entrega, recebido_em,
      fornecedor:fornecedores(nome), card:cards(numero, cliente:clientes(nome), unidade:unidades(nome))`)
    .or(`status.in.(faturado,em_transito),and(status.eq.recebido,recebido_em.gte.${lim})`)
    .order("previsao_entrega", { nullsFirst: false });
  const linhas = (bruto ?? []) as unknown as Linha[];
  const abertos = linhas.filter((l) => l.status !== "recebido");
  const entregues = linhas.filter((l) => l.status === "recebido").sort((a, b) => (b.recebido_em ?? "").localeCompare(a.recebido_em ?? ""));
  const atrasado = (l: Linha) => l.status === "em_transito" && l.previsao_entrega && Date.parse(`${l.previsao_entrega}T23:59:59`) < agora;

  const tabela = (lista: Linha[], entregue: boolean) => (
    <TabelaSimples
      cabecalho={entregue ? ["Cliente", "NF", "Distribuidora", "Transportadora", "Entregue em"] : ["Cliente", "Situação", "NF", "Faturado", "Distribuidora", "Transportadora / rastreio", "Previsão"]}
      linhas={lista.map((l) => {
        const cliente = (
          <Link key="c" href={`/compras/kit/${l.id}`} className="font-medium text-forte-900 hover:underline">
            {l.card?.cliente?.nome ?? "Cliente"} <span className="text-xs font-normal text-slate-400">#{l.card?.numero}</span>
          </Link>
        );
        return entregue
          ? [cliente, l.nf_numero ?? "—", l.fornecedor?.nome ?? "—", l.transportadora ?? "—", data(l.recebido_em)]
          : [cliente, <Selo key="s" cor={COR_COMPRA[l.status]}>{ROTULO_COMPRA[l.status]}</Selo>, l.nf_numero ?? "—", data(l.faturado_em),
            l.fornecedor?.nome ?? "—", [l.transportadora, l.rastreio].filter(Boolean).join(" · ") || "—",
            <span key="p" className={atrasado(l) ? "font-semibold text-rose-700" : ""}>{data(l.previsao_entrega)}{atrasado(l) ? " · atrasado" : ""}</span>];
      })} />
  );

  return (
    <Conteudo largo>
      <div className="grid gap-5 sm:grid-cols-3">
        <Indicador icone="caixa" tom="forte" rotulo="Faturados aguardando despacho" valor={abertos.filter((l) => l.status === "faturado").length} />
        <Indicador icone="seta" tom="roxo" rotulo="Em trânsito" valor={abertos.filter((l) => l.status === "em_transito").length}
          detalhe={`${abertos.filter(atrasado).length} atrasado(s)`} alerta={abertos.some(atrasado)} />
        <Indicador icone="calendario" tom="lume" rotulo="Entregues nos últimos 30 dias" valor={entregues.length} />
      </div>
      <Cartao titulo="A caminho">
        {abertos.length ? tabela(abertos, false) : <Vazio>Nenhum kit faturado ou em trânsito agora.</Vazio>}
      </Cartao>
      <Cartao titulo="Entregues (30 dias)">
        {entregues.length ? tabela(entregues, true) : <Vazio>Nenhuma entrega nos últimos 30 dias.</Vazio>}
      </Cartao>
    </Conteudo>
  );
}
