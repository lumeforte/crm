import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { Cabecalho, Cartao, Carregando, Campo, Selecao, AreaTexto, Selo, Vazio, botao, Indicador, TabelaSimples } from "@/components/ui";
import { FormAcao, BotaoEnviar } from "@/components/form-acao";
import { Icone } from "@/components/icone";
import { BotaoExcluirCard } from "./excluir";
import { Anexos, type ArquivoCard } from "./anexos";
import { configSupabase } from "@/lib/supabase/config";
import { COR_COMPRA, ROTULO_COMPRA } from "@/lib/compras";
import { brl, numero, data, dataHora, ORIGENS, SITUACAO, STATUS_DOC, TIPOS_ATIVIDADE, DIA_MS } from "@/lib/formato";
import { agoraDaRequisicao } from "@/lib/tempo";
import { PREMISSAS_PADRAO, type Premissas } from "@/lib/solar";
import { PADROES_CONTRATO } from "@/lib/contrato-padroes";
import { salvarCliente, salvarNegocio, registrarContato, novaTarefa, alternarTarefa, novaProposta, gerarContrato } from "./actions";

const ABAS = [
  ["geral", "Visão geral"],
  ["dados", "Dados do cliente"],
  ["propostas", "Propostas"],
  ["contratos", "Contratos"],
  ["arquivos", "Arquivos"],
  ["historico", "Histórico"],
] as const;

const FUNIS: Record<string, string> = { leads: "Leads", vendas: "Vendas", engenharia: "Engenharia", posvenda: "Pós-venda" };

export default function PaginaCard({ params, searchParams }: PageProps<"/cards/[id]">) {
  return (
    <Suspense fallback={<Carregando texto="Abrindo a ficha…" />}>
      <Ficha params={params} searchParams={searchParams} />
    </Suspense>
  );
}

type Cliente = {
  id: string; nome: string; tipo_pessoa: string; documento: string | null; telefone: string | null; email: string | null;
  cep: string | null; logradouro: string | null; numero: string | null; bairro: string | null; cidade: string | null; uf: string | null;
  consentimento_marketing: boolean;
  rg: string | null; representante_nome: string | null; representante_cpf: string | null;
};

async function Ficha({ params, searchParams }: Pick<PageProps<"/cards/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const aba = String((await searchParams).aba ?? "geral");
  const eu = await usuarioAtual();
  const agoraMs = await agoraDaRequisicao();
  const leitura = eu.permissoes.includes("somente.leitura");
  const supabase = await supabaseServer();

  const { data: card } = await supabase
    .from("cards")
    .select(`id, numero, situacao, origem, conta_luz, consumo_kwh, potencia_kwp, valor, fechado_em, agendado_em,
      ultimo_contato_em, observacoes, criado_em, motivo_perda, responsavel_id,
      cliente:clientes(*),
      responsavel:perfis!cards_responsavel_id_fkey(id, nome),
      posicoes:card_posicoes(funil_id, entrou_em, etapa:etapas(nome, tipo))`)
    .eq("id", id)
    .maybeSingle();
  if (!card) notFound();

  const cliente = card.cliente as unknown as Cliente;
  const responsavel = card.responsavel as unknown as { id: string; nome: string } | null;
  const posicoes = (card.posicoes as unknown as { funil_id: string; entrou_em: string; etapa: { nome: string; tipo: string } }[])
    .sort((a, b) => Object.keys(FUNIS).indexOf(a.funil_id) - Object.keys(FUNIS).indexOf(b.funil_id));

  const [{ data: atividades }, { data: tarefas }, { data: propostas }, { data: contratos }, { data: eventos }, { data: equipe }, { data: modelos }, { data: cfg }, { data: kits }] =
    await Promise.all([
      supabase.from("atividades").select("id, tipo, descricao, criado_em, autor:perfis(nome)").eq("card_id", id).order("criado_em", { ascending: false }).limit(50),
      supabase.from("tarefas").select("id, titulo, prazo, concluida_em, responsavel:perfis!tarefas_responsavel_id_fkey(nome)").eq("card_id", id).order("concluida_em", { nullsFirst: true }).order("prazo"),
      supabase.from("propostas").select("id, numero, potencia_kwp, valor, geracao_kwh_mes, payback_anos, status, criado_em").eq("card_id", id).order("numero", { ascending: false }),
      supabase.from("contratos").select("id, numero, status, criado_em, assinado_em, modelo:contrato_modelos(nome, versao)").eq("card_id", id).order("numero", { ascending: false }),
      supabase.from("card_eventos").select("id, tipo, descricao, criado_em, autor:perfis(nome)").eq("card_id", id).order("criado_em", { ascending: false }).limit(100),
      supabase.from("perfis").select("id, nome").eq("ativo", true).order("nome"),
      supabase.from("contrato_modelos").select("id, nome, versao").eq("ativo", true).order("versao", { ascending: false }),
      supabase.from("config").select("valor").eq("chave", "premissas_solar").maybeSingle(),
      supabase.rpc("situacao_kits", { p_cards: [id] }),
    ]);
  const kit = ((kits ?? []) as { status: string; previsao_entrega: string | null }[]).find((k) => k.status !== "arquivado");

  const premissas: Premissas = { ...PREMISSAS_PADRAO, ...((cfg?.valor as Partial<Premissas>) ?? {}) };
  const fone = cliente.telefone?.replace(/\D/g, "");
  const foneBR = fone && fone.length <= 11 ? `55${fone}` : fone;
  const situacao = SITUACAO[card.situacao] ?? SITUACAO.aberto;
  const diasSemContato = Math.floor((agoraMs - Date.parse(card.ultimo_contato_em ?? card.criado_em)) / DIA_MS);
  const pendentes = (tarefas ?? []).filter((t) => !t.concluida_em).length;
  const opcoesEquipe = (equipe ?? []).map((p) => [p.id, p.nome] as [string, string]);

  return (
    <>
      <Cabecalho
        voltar={`/funil/${posicoes.at(-1)?.funil_id ?? "vendas"}`}
        titulo={<span className="flex items-center gap-3">{cliente.nome} <span className="text-base font-normal text-slate-400">#{card.numero}</span></span>}
        subtitulo={
          <span className="flex flex-wrap items-center gap-2">
            <Selo cor={situacao.cor}>{situacao.rotulo}</Selo>
            {posicoes.map((p) => (
              <Link key={p.funil_id} href={`/funil/${p.funil_id}`}>
                <Selo cor="bg-slate-100 text-slate-700 hover:bg-slate-200">{FUNIS[p.funil_id]}: {p.etapa.nome}</Selo>
              </Link>
            ))}
            {kit && (
              <Selo cor={COR_COMPRA[kit.status]}>
                Kit: {ROTULO_COMPRA[kit.status]}{kit.status === "em_transito" && kit.previsao_entrega ? ` · chega ${data(kit.previsao_entrega)}` : ""}
              </Selo>
            )}
            <span>Responsável: {responsavel?.nome ?? "—"}</span>
          </span>
        }
        acoes={
          <>
            {eu.permissoes.includes("cards.excluir") && <BotaoExcluirCard id={id} nome={cliente.nome} />}
            {foneBR && <a href={`tel:+${foneBR}`} className={botao.secundario}><Icone nome="telefone" className="h-4 w-4" /> Ligar</a>}
            {foneBR && <a href={`https://wa.me/${foneBR}`} target="_blank" rel="noopener noreferrer" className={botao.primario}>WhatsApp</a>}
          </>
        }
      />

      <nav className="mx-6 mt-2 flex w-fit shrink-0 max-w-full gap-1 overflow-x-auto rounded-xl bg-areia-100 p-1 md:mx-10">
        {ABAS.map(([chave, rotulo]) => (
          <Link key={chave} href={`/cards/${id}?aba=${chave}`} scroll={false}
            className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition ${
              aba === chave ? "bg-white text-forte-900 shadow-sm" : "text-slate-500 hover:text-forte-700"}`}>
            {rotulo}
            {chave === "propostas" && propostas?.length ? <span className="ml-1.5 text-xs text-slate-400">{propostas.length}</span> : null}
            {chave === "contratos" && contratos?.length ? <span className="ml-1.5 text-xs text-slate-400">{contratos.length}</span> : null}
          </Link>
        ))}
      </nav>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-6 pb-12 pt-6 md:px-10">
        {aba === "geral" && (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <Indicador icone="dinheiro" tom="forte" rotulo="Valor do negócio" valor={brl(card.valor)} detalhe={card.potencia_kwp ? `${numero(card.potencia_kwp, 2)} kWp` : "sem proposta ainda"} />
              <Indicador icone="sol" tom="lume" rotulo="Conta de luz" valor={card.conta_luz ? brl(card.conta_luz) : "—"} detalhe={card.consumo_kwh ? `${numero(card.consumo_kwh)} kWh/mês` : "por mês"} />
              <Indicador icone="conversa" tom="roxo" rotulo="Último contato" valor={card.ultimo_contato_em ? `${diasSemContato}d` : "nunca"} detalhe={card.ultimo_contato_em ? dataHora(card.ultimo_contato_em) : "registre o primeiro contato"} />
              <Indicador icone="tarefa" tom="azul" rotulo="Tarefas pendentes" valor={pendentes} detalhe={card.agendado_em ? `Agendado: ${dataHora(card.agendado_em)}` : "nenhum agendamento"} />
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <div className="space-y-6 lg:col-span-3">
                {!leitura && (
                  <Cartao titulo="Registrar contato">
                    <FormAcao acao={registrarContato.bind(null, id)} limpar className="space-y-3">
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(TIPOS_ATIVIDADE).map(([v, r], i) => (
                          <label key={v} className="cursor-pointer">
                            <input type="radio" name="tipo" value={v} defaultChecked={i === 0} className="peer sr-only" />
                            <span className="inline-block rounded-full border border-slate-300 px-3 py-1 text-sm text-slate-600 peer-checked:border-forte-600 peer-checked:bg-forte-50 peer-checked:font-medium peer-checked:text-forte-700">{r}</span>
                          </label>
                        ))}
                      </div>
                      <textarea name="descricao" rows={3} placeholder="O que foi conversado? Próximo passo?"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-forte-600 focus:ring-2 focus:ring-forte-100" />
                      <div className="flex justify-end"><BotaoEnviar className={botao.primario}>Registrar</BotaoEnviar></div>
                    </FormAcao>
                  </Cartao>
                )}

                <Cartao titulo="Atividades">
                  {atividades?.length ? (
                    <ol className="space-y-4">
                      {atividades.map((a) => (
                        <li key={a.id} className="flex gap-3">
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-lume-400" />
                          <div className="min-w-0">
                            <p className="text-sm"><span className="font-medium text-forte-900">{TIPOS_ATIVIDADE[a.tipo] ?? a.tipo}</span>
                              <span className="text-slate-400"> · {(a.autor as unknown as { nome: string } | null)?.nome} · {dataHora(a.criado_em)}</span></p>
                            {a.descricao && <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-700">{a.descricao}</p>}
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : <Vazio>Nenhum contato registrado ainda.</Vazio>}
                </Cartao>
              </div>

              <div className="space-y-6 lg:col-span-2">
                <Cartao titulo="Tarefas">
                  <ul className="mb-4 space-y-2">
                    {(tarefas ?? []).map((t) => {
                      const atrasada = !t.concluida_em && t.prazo && Date.parse(t.prazo) < agoraMs;
                      return (
                        <li key={t.id} className="flex items-start gap-3 rounded-lg border border-slate-100 p-2.5">
                          <form action={async () => { "use server"; await alternarTarefa(t.id, id, !t.concluida_em); }}>
                            <button disabled={leitura} title={t.concluida_em ? "Reabrir" : "Concluir"}
                              className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded border ${t.concluida_em ? "border-forte-600 bg-forte-600 text-white" : "border-slate-300 hover:border-forte-600"}`}>
                              {t.concluida_em && "✓"}
                            </button>
                          </form>
                          <div className="min-w-0 text-sm">
                            <p className={t.concluida_em ? "text-slate-400 line-through" : "text-forte-900"}>{t.titulo}</p>
                            <p className={`text-xs ${atrasada ? "font-medium text-red-700" : "text-slate-500"}`}>
                              {t.prazo ? dataHora(t.prazo) : "sem prazo"} · {(t.responsavel as unknown as { nome: string } | null)?.nome ?? "—"}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                    {!tarefas?.length && <Vazio>Nenhuma tarefa.</Vazio>}
                  </ul>
                  {!leitura && (
                    <FormAcao acao={novaTarefa.bind(null, id)} limpar className="space-y-3 border-t border-slate-100 pt-4">
                      <Campo rotulo="Nova tarefa" nome="titulo" obrigatorio />
                      <div className="grid grid-cols-2 gap-3">
                        <Campo rotulo="Prazo" nome="prazo" tipo="datetime-local" />
                        <Selecao rotulo="Para" nome="responsavel_id" valor={eu.id} opcoes={opcoesEquipe} />
                      </div>
                      <div className="flex justify-end"><BotaoEnviar className={botao.secundario}>Adicionar tarefa</BotaoEnviar></div>
                    </FormAcao>
                  )}
                </Cartao>

                <Cartao titulo="Negócio">
                  <FormAcao acao={salvarNegocio.bind(null, id)} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <Selecao rotulo="Responsável" nome="responsavel_id" valor={card.responsavel_id} opcoes={opcoesEquipe} desativado={leitura} />
                      <Selecao rotulo="Origem" nome="origem" valor={card.origem} opcoes={ORIGENS} vazio="—" desativado={leitura} />
                      <Campo rotulo="Conta de luz (R$/mês)" nome="conta_luz" valor={card.conta_luz} desativado={leitura} />
                      <Campo rotulo="Consumo (kWh/mês)" nome="consumo_kwh" valor={card.consumo_kwh} desativado={leitura} />
                      <Campo rotulo="Potência (kWp)" nome="potencia_kwp" valor={card.potencia_kwp} desativado={leitura} />
                      <Campo rotulo="Valor (R$)" nome="valor" valor={card.valor} desativado={leitura} />
                    </div>
                    <Campo rotulo="Visita / próximo compromisso" nome="agendado_em" tipo="datetime-local" valor={paraCampoDataHora(card.agendado_em)} desativado={leitura} />
                    <AreaTexto rotulo="Observações" nome="observacoes" valor={card.observacoes} desativado={leitura} />
                    {!leitura && <div className="flex justify-end"><BotaoEnviar className={botao.primario}>Salvar</BotaoEnviar></div>}
                  </FormAcao>
                </Cartao>
              </div>
            </div>
          </>
        )}

        {aba === "arquivos" && <Arquivos cardId={id} eu={eu.id} leitura={leitura} podeExcluirTodos={eu.permissoes.includes("cards.excluir")} />}

        {aba === "dados" && (
          <Cartao titulo="Dados do cliente">
            <FormAcao acao={salvarCliente.bind(null, cliente.id, id)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-6">
                <Campo rotulo="Nome completo / razão social" nome="nome" valor={cliente.nome} obrigatorio className="sm:col-span-4" desativado={leitura} />
                <Selecao rotulo="Tipo" nome="tipo_pessoa" valor={cliente.tipo_pessoa} opcoes={[["pf", "Pessoa física"], ["pj", "Empresa"]]} className="sm:col-span-2" desativado={leitura} />
                <Campo rotulo="CPF / CNPJ" nome="documento" valor={cliente.documento} className="sm:col-span-2" desativado={leitura}
                  ajuda="Só é preciso para o contrato." />
                <Campo rotulo="RG (pessoa física)" nome="rg" valor={cliente.rg} className="sm:col-span-2" desativado={leitura} />
                <Campo rotulo="Telefone / WhatsApp" nome="telefone" valor={cliente.telefone} className="sm:col-span-2" desativado={leitura} />
                <Campo rotulo="Representante legal (empresa)" nome="representante_nome" valor={cliente.representante_nome} className="sm:col-span-3" desativado={leitura} ajuda="Quem assina pela empresa." />
                <Campo rotulo="CPF do representante" nome="representante_cpf" valor={cliente.representante_cpf} className="sm:col-span-3" desativado={leitura} />
                <Campo rotulo="E-mail" nome="email" tipo="email" valor={cliente.email} className="sm:col-span-2" desativado={leitura} />
                <Campo rotulo="CEP" nome="cep" valor={cliente.cep} className="sm:col-span-2" desativado={leitura} />
                <Campo rotulo="Rua / avenida" nome="logradouro" valor={cliente.logradouro} className="sm:col-span-3" desativado={leitura} />
                <Campo rotulo="Número" nome="numero" valor={cliente.numero} className="sm:col-span-1" desativado={leitura} />
                <Campo rotulo="Bairro" nome="bairro" valor={cliente.bairro} className="sm:col-span-2" desativado={leitura} />
                <Campo rotulo="Cidade" nome="cidade" valor={cliente.cidade} className="sm:col-span-3" desativado={leitura} />
                <Campo rotulo="UF" nome="uf" valor={cliente.uf} className="sm:col-span-1" desativado={leitura} />
              </div>
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input type="checkbox" name="consentimento_marketing" defaultChecked={cliente.consentimento_marketing} disabled={leitura} className="mt-0.5" />
                O cliente autorizou receber novidades e ofertas da Lume Forte (LGPD: só marque com o consentimento dele).
              </label>
              {!leitura && <div className="flex justify-end"><BotaoEnviar className={botao.primario}>Salvar dados</BotaoEnviar></div>}
            </FormAcao>
          </Cartao>
        )}

        {aba === "propostas" && (
          <>
            <Cartao titulo="Propostas">
              {propostas?.length ? (
                <TabelaSimples
                  cabecalho={["Nº", "Data", "Potência", "Geração", "Payback", "Valor", ""]}
                  linhas={propostas.map((p) => [
                    `#${p.numero}`, data(p.criado_em), `${numero(p.potencia_kwp, 2)} kWp`, `${numero(p.geracao_kwh_mes)} kWh/mês`,
                    p.payback_anos ? `${numero(p.payback_anos, 1)} anos` : "—", brl(p.valor),
                    <Link key="v" href={`/propostas/${p.id}`} className={botao.link}>Abrir</Link>,
                  ])}
                />
              ) : <Vazio>Nenhuma proposta ainda. Monte a primeira abaixo.</Vazio>}
            </Cartao>
            {!leitura && (
              <Cartao titulo="Nova proposta" acoes={<Link href={`/propostas/nova?card=${id}`} className={botao.link}>Usar a proposta rápida →</Link>}>
                <FormAcao acao={novaProposta.bind(null, id)} irPara="/propostas/" className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-4">
                    <Campo rotulo="Potência (kWp)" nome="potencia_kwp" valor={card.potencia_kwp} obrigatorio />
                    <Campo rotulo="Investimento (R$)" nome="valor" valor={card.valor} obrigatorio />
                    <Campo rotulo="Consumo do cliente (kWh/mês)" nome="consumo_kwh" valor={card.consumo_kwh} />
                    <Campo rotulo="Validade (dias)" nome="validade_dias" valor={10} />
                    <Campo rotulo="Módulo (marca/modelo)" nome="modulo" className="sm:col-span-2" />
                    <Campo rotulo="Qtd. módulos" nome="qtd_modulos" />
                    <span />
                    <Campo rotulo="Inversor (marca/modelo)" nome="inversor" className="sm:col-span-2" />
                    <Campo rotulo="Qtd. inversores" nome="qtd_inversores" valor={1} />
                  </div>
                  <details className="rounded-lg bg-slate-50 p-4 text-sm">
                    <summary className="cursor-pointer font-medium text-forte-700">Premissas do cálculo</summary>
                    <div className="mt-3 grid gap-4 sm:grid-cols-3">
                      <Campo rotulo="Tarifa (R$/kWh com impostos)" nome="tarifa_kwh" valor={premissas.tarifa_kwh} />
                      <Campo rotulo="Irradiação da cidade (kWh/m²/dia)" nome="irradiacao" valor={premissas.irradiacao_media_kwh_m2_dia} />
                      <p className="text-xs text-slate-500 sm:pt-6">
                        Também entram: perdas do sistema ({Math.round((1 - premissas.taxa_desempenho) * 100)}%), reajuste da tarifa ({Math.round(premissas.reajuste_tarifa_ano * 100)}% ao ano) e desgaste dos módulos ({numero(premissas.degradacao_modulo_ano * 100, 1)}% ao ano).
                      </p>
                    </div>
                  </details>
                  <AreaTexto rotulo="Observações para o cliente" nome="observacoes" linhas={2} />
                  <div className="flex justify-end"><BotaoEnviar className={botao.destaque} pendente="Calculando…">Calcular e criar proposta</BotaoEnviar></div>
                </FormAcao>
              </Cartao>
            )}
          </>
        )}

        {aba === "contratos" && (
          <>
            <Cartao titulo="Contratos">
              {contratos?.length ? (
                <TabelaSimples
                  cabecalho={["Nº", "Modelo", "Criado em", "Status", ""]}
                  linhas={contratos.map((c) => {
                    const m = c.modelo as unknown as { nome: string; versao: number } | null;
                    const s = STATUS_DOC[c.status];
                    return [`#${c.numero}`, `${m?.nome ?? ""} (v${m?.versao ?? "?"})`, data(c.criado_em), <Selo key="s" cor={s.cor}>{s.rotulo}</Selo>,
                      <Link key="v" href={`/contratos/${c.id}`} className={botao.link}>Abrir</Link>];
                  })}
                />
              ) : <Vazio>Nenhum contrato ainda.</Vazio>}
            </Cartao>
            {!leitura && (
              <Cartao titulo="Gerar contrato" acoes={propostas?.length ? <Link href={`/contratos/novo?proposta=${propostas[0].id}`} className={botao.link}>Usar o contrato rápido →</Link> : undefined}>
                {!propostas?.length ? (
                  <Vazio>Crie uma proposta primeiro: o contrato usa os valores e o sistema da proposta aprovada.</Vazio>
                ) : !modelos?.length ? (
                  <Vazio>Não há modelo de contrato ativo. Peça ao administrador em Contratos → Modelos.</Vazio>
                ) : (
                  <FormAcao acao={gerarContrato.bind(null, id)} irPara="/contratos/" className="space-y-4">
                    {!cliente.documento && (
                      <p className="rounded-lg bg-lume-50 px-3 py-2 text-sm text-lume-600">
                        Falta o CPF/CNPJ do cliente. <Link href={`/cards/${id}?aba=dados`} className="font-medium underline">Completar dados</Link> — senão o contrato sai com o campo destacado para preencher.
                      </p>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Selecao rotulo="Proposta aprovada" nome="proposta_id" opcoes={propostas.map((p) => [p.id, `#${p.numero} — ${numero(p.potencia_kwp, 2)} kWp — ${brl(p.valor)}`])} />
                      <Selecao rotulo="Modelo" nome="modelo_id" opcoes={modelos.map((m) => [m.id, `${m.nome} (v${m.versao})`])} />
                      <Campo rotulo="Forma de pagamento" nome="forma_pagamento" className="sm:col-span-2" obrigatorio
                        ajuda="Ex.: 30% de entrada via PIX e 70% em 12 parcelas no cartão; ou financiamento pelo banco X." />
                      <Campo rotulo="Prazo de instalação (dias)" nome="prazo_instalacao_dias" valor={PADROES_CONTRATO.prazo_instalacao_dias} />
                      <Campo rotulo="Endereço da instalação" nome="endereco_instalacao" ajuda="Em branco = endereço do cliente." />
                      <Campo rotulo="Foro — cidade" nome="foro_cidade" />
                      <Campo rotulo="Foro — UF" nome="foro_uf" />
                    </div>
                    <AreaTexto rotulo="Garantias" nome="garantias" valor={PADROES_CONTRATO.garantias} linhas={4} />
                    <AreaTexto rotulo="Desistência e cancelamento" nome="cancelamento" valor={PADROES_CONTRATO.cancelamento} linhas={4} />
                    <AreaTexto rotulo="Condições específicas" nome="condicoes_especificas" valor={PADROES_CONTRATO.condicoes_especificas} linhas={2} />
                    <div className="flex justify-end"><BotaoEnviar className={botao.destaque} pendente="Gerando…">Gerar contrato</BotaoEnviar></div>
                  </FormAcao>
                )}
              </Cartao>
            )}
          </>
        )}

        {aba === "historico" && (
          <Cartao titulo="Histórico do card">
            {eventos?.length ? (
              <ol className="space-y-3">
                {eventos.map((e) => (
                  <li key={e.id} className="text-sm">
                    <span className="text-slate-400">{dataHora(e.criado_em)} · {(e.autor as unknown as { nome: string } | null)?.nome ?? "sistema"} · </span>
                    <span className="text-slate-700">{e.descricao ?? e.tipo}</span>
                  </li>
                ))}
              </ol>
            ) : <Vazio>Sem eventos.</Vazio>}
          </Cartao>
        )}
      </main>
    </>
  );
}

function paraCampoDataHora(v: string | null) {
  if (!v) return null;
  // mostra no horário de Brasília, no formato do campo datetime-local
  const d = new Date(Date.parse(v) - 3 * 3600_000);
  return d.toISOString().slice(0, 16);
}


/** Aba Arquivos: lista com links temporários (1 hora) gerados no servidor. */
async function Arquivos({ cardId, eu, leitura, podeExcluirTodos }: { cardId: string; eu: string; leitura: boolean; podeExcluirTodos: boolean }) {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("anexos")
    .select("id, nome, categoria, caminho, tamanho, tipo_mime, criado_em, criado_por, autor:perfis(nome)")
    .eq("card_id", cardId).order("criado_em", { ascending: false });
  const lista = data ?? [];
  const { data: links } = lista.length
    ? await supabase.storage.from("anexos").createSignedUrls(lista.map((a) => a.caminho), 3600)
    : { data: [] };
  const url = new Map((links ?? []).map((l) => [l.path, l.signedUrl]));
  const arquivos: ArquivoCard[] = lista.map((a) => ({
    id: a.id, nome: a.nome, categoria: a.categoria, tamanho: a.tamanho, tipo_mime: a.tipo_mime, criado_em: a.criado_em,
    autor: (a.autor as unknown as { nome: string } | null)?.nome ?? null, url: url.get(a.caminho) ?? null, meu: a.criado_por === eu,
  }));
  const { url: supabaseUrl, chave } = configSupabase();
  return <Anexos cardId={cardId} arquivos={arquivos} podeEnviar={!leitura} podeExcluirTodos={podeExcluirTodos} supabaseUrl={supabaseUrl} supabaseChave={chave} />;
}
