import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { configSupabase } from "@/lib/supabase/config";
import { usuarioAtual } from "@/lib/auth";
import { AreaTexto, Cabecalho, Campo, Carregando, Cartao, Conteudo, Selecao, SemPermissao, Selo, TabelaSimples, Vazio, botao } from "@/components/ui";
import { FormAcao, BotaoEnviar } from "@/components/form-acao";
import { brl, data, numero, paraCampo } from "@/lib/formato";
import { COR_COMPRA, ETAPAS_COMPRA, ORDEM_COMPRA, ROTULO_COMPRA, etapaAnterior, proximaEtapa, type StatusCompra } from "@/lib/compras";
import { Anexos, type ArquivoCard } from "@/app/(app)/cards/[id]/anexos";
import { salvarCotacao, salvarPedido } from "../../actions";
import { AcoesCotacao, BotaoEtapa, ProximoPasso } from "./acoes";

export default function PaginaKit({ params }: PageProps<"/compras/kit/[id]">) {
  return (
    <Suspense fallback={<Carregando texto="Carregando a compra…" />}>
      <Kit params={params} />
    </Suspense>
  );
}

type Pedido = {
  id: string; card_id: string; status: StatusCompra; status_em: string; kwp: number | null; descricao: string | null; observacoes: string | null;
  fornecedor_id: string | null; valor: number | null; pedido_numero: string | null; pedido_em: string | null; vencimento: string | null;
  nf_numero: string | null; faturado_em: string | null; transportadora: string | null; rastreio: string | null; despachado_em: string | null;
  previsao_entrega: string | null; recebido_em: string | null; criado_em: string; atualizado_em: string;
  fornecedor: { nome: string } | null;
  conta: { pago_em: string | null; vencimento: string } | null;
  card: { id: string; numero: number; fechado_em: string | null; potencia_kwp: number | null; valor: number | null; cliente: { nome: string; telefone: string | null } | null; unidade: { nome: string } | null } | null;
};

async function Kit({ params }: { params: PageProps<"/compras/kit/[id]">["params"] }) {
  const { id } = await params;
  const eu = await usuarioAtual();
  const podeVer = eu.permissoes.includes("compras.gerenciar") || eu.permissoes.includes("financeiro.ver");
  if (!podeVer) return <Conteudo><SemPermissao /></Conteudo>;
  const pode = eu.permissoes.includes("compras.gerenciar") && !eu.permissoes.includes("somente.leitura");
  const supabase = await supabaseServer();

  const { data: bruto } = await supabase.from("pedidos_kit")
    .select(`id, card_id, status, status_em, kwp, descricao, observacoes, fornecedor_id, valor, pedido_numero, pedido_em, vencimento, nf_numero,
      faturado_em, transportadora, rastreio, despachado_em, previsao_entrega, recebido_em, criado_em, atualizado_em,
      fornecedor:fornecedores(nome), conta:contas_pagar(pago_em, vencimento),
      card:cards(id, numero, fechado_em, potencia_kwp, valor, cliente:clientes(nome, telefone), unidade:unidades(nome))`)
    .eq("id", id).maybeSingle();
  if (!bruto) notFound();
  const p = bruto as unknown as Pedido;

  const [{ data: cotacoes }, { data: fornecedores }, { data: notas }] = await Promise.all([
    supabase.from("cotacoes").select("id, valor, prazo_dias, condicao, descricao, escolhida, fornecedor:fornecedores(nome)").eq("pedido_id", id).order("valor"),
    supabase.from("fornecedores").select("id, nome, tipo").eq("ativo", true).order("nome"),
    supabase.from("anexos").select("id, nome, categoria, caminho, tamanho, tipo_mime, criado_em, criado_por, autor:perfis(nome)")
      .eq("card_id", p.card_id).eq("categoria", "nota_fiscal").order("criado_em", { ascending: false }),
  ]);
  const { data: links } = notas?.length
    ? await supabase.storage.from("anexos").createSignedUrls(notas.map((a) => a.caminho), 3600)
    : { data: [] };
  const url = new Map((links ?? []).map((l) => [l.path, l.signedUrl]));
  const arquivos: ArquivoCard[] = (notas ?? []).map((a) => ({
    id: a.id, nome: a.nome, categoria: a.categoria, tamanho: a.tamanho, tipo_mime: a.tipo_mime, criado_em: a.criado_em,
    autor: (a.autor as unknown as { nome: string } | null)?.nome ?? null, url: url.get(a.caminho) ?? null, meu: a.criado_por === eu.id,
  }));

  const cliente = p.card?.cliente?.nome ?? "Cliente";
  const arquivado = p.status === "arquivado";
  const proxima = arquivado ? null : proximaEtapa(p.status);
  const voltar = arquivado ? null : etapaAnterior(p.status);
  const indice = ORDEM_COMPRA.indexOf(p.status);
  const valores: Record<string, unknown> = { ...p };
  const opcoesForn = (fornecedores ?? []).map((f) => [f.id, f.nome] as [string, string]);
  const melhor = cotacoes?.length ? Math.min(...cotacoes.map((c) => Number(c.valor))) : null;
  const pesoKit = p.valor && p.card?.valor ? (p.valor / p.card.valor) * 100 : null;
  const datas: Partial<Record<StatusCompra, string | null>> = {
    a_comprar: p.card?.fechado_em ?? p.criado_em, comprado: p.pedido_em, faturado: p.faturado_em, em_transito: p.despachado_em, recebido: p.recebido_em,
  };

  return (
    <>
      <Cabecalho voltar="/compras"
        titulo={<span className="flex items-center gap-3">Kit de {cliente} <span className="text-base font-normal text-slate-400">#{p.card?.numero}</span></span>}
        subtitulo={
          <span className="flex flex-wrap items-center gap-2">
            <Selo cor={COR_COMPRA[p.status]}>{ROTULO_COMPRA[p.status]}</Selo>
            {p.card?.unidade?.nome && <span>{p.card.unidade.nome}</span>}
            {p.card?.fechado_em && <span>· venda em {data(p.card.fechado_em)}</span>}
            <Link href={`/cards/${p.card_id}`} className={botao.link}>Abrir ficha do cliente →</Link>
          </span>
        }
        acoes={pode ? (
          arquivado
            ? <BotaoEtapa id={id} status="a_comprar" rotulo="Reabrir compra" />
            : <BotaoEtapa id={id} status="arquivado" rotulo="Arquivar" confirmar="Arquivar esta compra? Ela sai do quadro, mas fica no histórico." />
        ) : undefined}
      />

      <Conteudo largo>
        {/* linha do tempo */}
        <ol className="cartao grid grid-cols-3 gap-y-4 p-5 sm:grid-cols-6">
          {ETAPAS_COMPRA.map((e, i) => {
            const feito = !arquivado && (i < indice || (p.status === "recebido" && i === indice));
            const atual = !arquivado && i === indice && p.status !== "recebido";
            return (
              <li key={e.id} className="flex flex-col items-center text-center">
                <span className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ${
                  feito ? "bg-emerald-500 text-white" : atual ? "bg-lume-400 text-forte-900 ring-4 ring-lume-100" : "bg-slate-100 text-slate-400"}`}>
                  {feito ? "✓" : i + 1}
                </span>
                <span className={`mt-2 text-xs font-medium ${atual ? "text-forte-900" : "text-slate-500"}`}>{e.nome}</span>
                <span className="text-[11px] text-slate-400">{datas[e.id] && (feito || atual) ? data(datas[e.id]) : ""}</span>
              </li>
            );
          })}
        </ol>

        <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
          <div className="space-y-6">
            {pode && proxima && (
              <Cartao titulo={`Próximo passo: ${ROTULO_COMPRA[proxima]}`}
                acoes={voltar ? <BotaoEtapa id={id} status={voltar} rotulo={`Voltar para “${ROTULO_COMPRA[voltar]}”`} estilo="link" /> : undefined}>
                {proxima === "cotando" ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-slate-600">Lance a primeira cotação abaixo: a compra passa sozinha para “Em cotação”. Já tem fornecedor certo? Pule direto:</p>
                    <BotaoEtapa id={id} status="cotando" rotulo="Marcar em cotação" />
                  </div>
                ) : (
                  <ProximoPasso key={p.atualizado_em} id={id} proxima={proxima} valores={valores} fornecedores={fornecedores ?? []} />
                )}
              </Cartao>
            )}
            {p.status === "recebido" && (
              <div className="rounded-2xl bg-emerald-50 px-5 py-4 text-sm text-emerald-800 ring-1 ring-emerald-100">
                Kit entregue em {data(p.recebido_em)}. A Engenharia já vê o aviso na ficha do cliente e pode agendar a instalação.
                {pode && voltar && <span className="ml-2"><BotaoEtapa id={id} status={voltar} rotulo="Desfazer entrega" estilo="link" /></span>}
              </div>
            )}

            <Cartao titulo="Cotações" acoes={melhor !== null ? <span className="text-xs text-slate-500">{cotacoes!.length} {cotacoes!.length === 1 ? "distribuidora" : "distribuidoras"}</span> : undefined}>
              {cotacoes?.length ? (
                <TabelaSimples cabecalho={["Distribuidora", "Valor", "Prazo", "Condição", "O que oferece", ""]}
                  linhas={cotacoes.map((c) => [
                    <span key="f" className="font-medium text-forte-900">{(c.fornecedor as unknown as { nome: string } | null)?.nome ?? "—"}</span>,
                    <span key="v" className={Number(c.valor) === melhor && cotacoes.length > 1 ? "font-semibold text-emerald-700" : ""}>
                      {brl(c.valor)}{Number(c.valor) === melhor && cotacoes.length > 1 ? " · menor" : ""}
                    </span>,
                    c.prazo_dias === null ? "—" : `${c.prazo_dias} dias`,
                    c.condicao ?? "—",
                    c.descricao ?? "—",
                    <AcoesCotacao key="a" pedidoId={id} cotacaoId={c.id} escolhida={c.escolhida}
                      podeEscolher={pode && (p.status === "a_comprar" || p.status === "cotando")} />,
                  ])} />
              ) : <Vazio>Nenhuma cotação ainda. Peça preço a duas ou três distribuidoras e lance aqui para comparar.</Vazio>}
              {pode && (p.status === "a_comprar" || p.status === "cotando") && (
                <FormAcao acao={salvarCotacao.bind(null, id)} limpar className="mt-5 space-y-4 border-t border-areia-100 pt-5">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Selecao rotulo="Distribuidora" nome="fornecedor_id" opcoes={opcoesForn} vazio="Escolha…" />
                    <Campo rotulo="Valor (R$)" nome="valor" obrigatorio />
                    <Campo rotulo="Prazo de entrega (dias)" nome="prazo_dias" tipo="number" />
                    <Campo rotulo="Condição de pagamento" nome="condicao" />
                    <Campo rotulo="O que oferece (placa, inversor)" nome="descricao" className="sm:col-span-2" />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <Link href="/compras/cadastros" className={botao.link}>Cadastrar distribuidora</Link>
                    <BotaoEnviar className={botao.primario}>Lançar cotação</BotaoEnviar>
                  </div>
                </FormAcao>
              )}
            </Cartao>

            <Cartao titulo="Nota fiscal">
              <Anexos cardId={p.card_id} arquivos={arquivos} podeEnviar={pode} podeExcluirTodos={eu.permissoes.includes("cards.excluir")}
                supabaseUrl={configSupabase().url} supabaseChave={configSupabase().chave} categorias={[["nota_fiscal", "Nota fiscal"]]} />
            </Cartao>
          </div>

          <div className="space-y-6">
            <Cartao titulo="Resumo">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <dt className="text-slate-500">Sistema vendido</dt>
                <dd className="text-right font-medium text-forte-900">{p.kwp ?? p.card?.potencia_kwp ? `${numero(p.kwp ?? p.card?.potencia_kwp, 2)} kWp` : "—"}</dd>
                <dt className="text-slate-500">Valor da venda</dt>
                <dd className="text-right font-medium text-forte-900">{brl(p.card?.valor)}</dd>
                <dt className="text-slate-500">Custo do kit</dt>
                <dd className="text-right font-medium text-forte-900">{p.valor ? brl(p.valor) : "—"}</dd>
                <dt className="text-slate-500">Kit / venda</dt>
                <dd className="text-right font-medium text-forte-900">{pesoKit === null ? "—" : `${numero(pesoKit, 0)}% da venda`}</dd>
                <dt className="text-slate-500">Distribuidora</dt>
                <dd className="text-right font-medium text-forte-900">{p.fornecedor?.nome ?? "—"}</dd>
                <dt className="text-slate-500">Pagamento</dt>
                <dd className="text-right font-medium text-forte-900">
                  {p.conta ? (p.conta.pago_em ? <span className="text-emerald-700">pago em {data(p.conta.pago_em)}</span> : `vence ${data(p.conta.vencimento)}`) : "—"}
                </dd>
                {p.rastreio && (<><dt className="text-slate-500">Rastreio</dt><dd className="text-right font-medium text-forte-900">{p.transportadora ? `${p.transportadora} · ` : ""}{p.rastreio}</dd></>)}
                {p.previsao_entrega && p.status !== "recebido" && (<><dt className="text-slate-500">Previsão de entrega</dt><dd className="text-right font-medium text-forte-900">{data(p.previsao_entrega)}</dd></>)}
              </dl>
              {p.valor && <p className="mt-4 text-xs text-slate-500">O custo do kit entra sozinho em Custos de obra{p.vencimento ? " e em Contas a pagar" : ""}.</p>}
            </Cartao>

            <Cartao titulo="Dados da compra">
              <FormAcao key={p.atualizado_em} acao={salvarPedido.bind(null, id)} className="space-y-4">
                <fieldset disabled={!pode} className="grid gap-4 sm:grid-cols-2">
                  <AreaTexto rotulo="O que comprar" nome="descricao" valor={p.descricao} linhas={2} className="sm:col-span-2" />
                  <Selecao rotulo="Distribuidora" nome="fornecedor_id" valor={p.fornecedor_id} opcoes={opcoesForn} vazio="—" />
                  <Campo rotulo="Valor do pedido (R$)" nome="valor" valor={paraCampo(p.valor)} />
                  <Campo rotulo="Nº do pedido" nome="pedido_numero" valor={p.pedido_numero} />
                  <Campo rotulo="Data do pedido" nome="pedido_em" tipo="date" valor={p.pedido_em} />
                  <Campo rotulo="Vencimento do pagamento" nome="vencimento" tipo="date" valor={p.vencimento} />
                  <Campo rotulo="Nº da nota fiscal" nome="nf_numero" valor={p.nf_numero} />
                  <Campo rotulo="Faturado em" nome="faturado_em" tipo="date" valor={p.faturado_em} />
                  <Campo rotulo="Transportadora" nome="transportadora" valor={p.transportadora} />
                  <Campo rotulo="Rastreio" nome="rastreio" valor={p.rastreio} />
                  <Campo rotulo="Despachado em" nome="despachado_em" tipo="date" valor={p.despachado_em} />
                  <Campo rotulo="Previsão de entrega" nome="previsao_entrega" tipo="date" valor={p.previsao_entrega} />
                  <Campo rotulo="Entregue em" nome="recebido_em" tipo="date" valor={p.recebido_em} />
                  <AreaTexto rotulo="Observações" nome="observacoes" valor={p.observacoes} linhas={2} className="sm:col-span-2" />
                </fieldset>
                {pode && <div className="flex justify-end"><BotaoEnviar className={botao.secundario}>Salvar dados</BotaoEnviar></div>}
              </FormAcao>
            </Cartao>
          </div>
        </div>
      </Conteudo>
    </>
  );
}
