import Link from "next/link";
import { Suspense } from "react";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { Cabecalho, Conteudo, Cartao, Carregando, Campo, botao, estiloCampo, SemPermissao } from "@/components/ui";
import { FormAcao, BotaoEnviar } from "@/components/form-acao";
import { PREMISSAS_PADRAO, type Premissas } from "@/lib/solar";
import { IntegracaoLeads } from "./integracao-leads";
import { salvarEmpresa, salvarMetas, salvarPremissas, novaUnidade, salvarEtapa } from "./actions";

export default function PaginaConfiguracoes() {
  return (
    <>
      <Cabecalho titulo="Configurações" subtitulo="Dados da empresa, metas, cálculo da proposta, unidades e etapas dos funis." />
      <Suspense fallback={<Carregando />}><Configuracoes /></Suspense>
    </>
  );
}

const FUNIS: [string, string][] = [["leads", "Leads"], ["vendas", "Vendas"], ["engenharia", "Engenharia"], ["posvenda", "Pós-venda"]];

async function Configuracoes() {
  const eu = await usuarioAtual();
  if (!eu.permissoes.includes("config.editar")) return <Conteudo><SemPermissao /></Conteudo>;
  const supabase = await supabaseServer();
  const [{ data: empresa }, { data: cfg }, { data: unidades }, { data: etapas }] = await Promise.all([
    supabase.from("empresa").select("*").eq("id", 1).maybeSingle(),
    supabase.from("config").select("chave, valor"),
    supabase.from("unidades").select("id, nome, cidade, uf").order("nome"),
    supabase.from("etapas").select("id, funil_id, nome, ordem, tipo, dias_alerta, instrucao").order("ordem"),
  ]);
  const metas = (cfg?.find((c) => c.chave === "metas")?.valor ?? {}) as Record<string, number>;
  const p: Premissas = { ...PREMISSAS_PADRAO, ...((cfg?.find((c) => c.chave === "premissas_solar")?.valor as Partial<Premissas>) ?? {}) };
  const pct = (v: number) => Math.round(v * 1000) / 10;
  const integracao = (cfg?.find((c) => c.chave === "integracao_leads")?.valor ?? {}) as { gerada_em?: string; unidade_id?: string };

  return (
    <Conteudo largo>
      <Cartao titulo="Receber leads do site e de anúncios">
        <IntegracaoLeads unidades={unidades ?? []} geradaEm={integracao.gerada_em ?? null} unidadeAtual={integracao.unidade_id ?? null} />
      </Cartao>
      <div className="grid gap-6 xl:grid-cols-2">
        <Cartao titulo="Empresa">
          <FormAcao acao={salvarEmpresa} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo rotulo="Razão social" nome="razao_social" valor={empresa?.razao_social} className="sm:col-span-2" />
              <Campo rotulo="Nome fantasia" nome="nome_fantasia" valor={empresa?.nome_fantasia} />
              <Campo rotulo="CNPJ" nome="cnpj" valor={empresa?.cnpj} />
              <Campo rotulo="Endereço" nome="endereco" valor={empresa?.endereco} className="sm:col-span-2" />
              <Campo rotulo="Cidade" nome="cidade" valor={empresa?.cidade} />
              <Campo rotulo="UF" nome="uf" valor={empresa?.uf} />
              <Campo rotulo="Telefone" nome="telefone" valor={empresa?.telefone} />
              <Campo rotulo="E-mail" nome="email" tipo="email" valor={empresa?.email} />
            </div>
            <div className="flex justify-end"><BotaoEnviar className={botao.primario}>Salvar</BotaoEnviar></div>
          </FormAcao>
        </Cartao>

        <div className="space-y-6">
          <Cartao titulo="Metas" acoes={<Link href="/configuracoes/metas" className={botao.link}>Metas por mês e unidade →</Link>}>
            <FormAcao acao={salvarMetas} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo rotulo="Faturamento mensal da unidade (R$)" nome="faturamento_mensal_unidade" valor={metas.faturamento_mensal_unidade} />
                <Campo rotulo="Faturamento mensal por vendedor (R$)" nome="faturamento_mensal_vendedor" valor={metas.faturamento_mensal_vendedor} />
                <Campo rotulo="Ligações por dia" nome="ligacoes_dia" valor={metas.ligacoes_dia} />
                <Campo rotulo="Propostas por dia" nome="propostas_dia" valor={metas.propostas_dia} />
                <Campo rotulo="Visitas por dia" nome="visitas_dia" valor={metas.visitas_dia} />
                <Campo rotulo="Follow-ups por dia" nome="followups_dia" valor={metas.followups_dia} />
                <Campo rotulo="Prospecções por dia" nome="prospeccoes_dia" valor={metas.prospeccoes_dia} />
              </div>
              <div className="flex justify-end"><BotaoEnviar className={botao.primario}>Salvar metas</BotaoEnviar></div>
            </FormAcao>
          </Cartao>

          <Cartao titulo="Cálculo da proposta solar">
            <FormAcao acao={salvarPremissas} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <Campo rotulo="Tarifa (R$/kWh)" nome="tarifa_kwh" valor={p.tarifa_kwh} />
                <Campo rotulo="Irradiação (kWh/m²/dia)" nome="irradiacao" valor={p.irradiacao_media_kwh_m2_dia} />
                <Campo rotulo="Perdas do sistema (%)" nome="perdas" valor={pct(1 - p.taxa_desempenho)} />
                <Campo rotulo="Reajuste da tarifa (% ao ano)" nome="reajuste" valor={pct(p.reajuste_tarifa_ano)} />
                <Campo rotulo="Desgaste dos módulos (% ao ano)" nome="degradacao" valor={pct(p.degradacao_modulo_ano)} />
                <Campo rotulo="Anos da análise" nome="anos_analise" valor={p.anos_analise} />
              </div>
              <p className="text-xs text-slate-500">Valores padrão da empresa. O vendedor ainda pode ajustar tarifa e irradiação em cada proposta.</p>
              <div className="flex justify-end"><BotaoEnviar className={botao.primario}>Salvar premissas</BotaoEnviar></div>
            </FormAcao>
          </Cartao>
        </div>
      </div>

      <Cartao titulo="Unidades">
        <ul className="mb-4 flex flex-wrap gap-2">
          {(unidades ?? []).map((u) => (
            <li key={u.id} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm">{u.nome}{u.cidade && <span className="text-slate-500"> · {u.cidade}/{u.uf}</span>}</li>
          ))}
        </ul>
        <FormAcao acao={novaUnidade} limpar className="flex flex-wrap items-end gap-3">
          <Campo rotulo="Nova unidade" nome="nome" obrigatorio />
          <Campo rotulo="Cidade" nome="cidade" />
          <Campo rotulo="UF" nome="uf" className="w-20" />
          <BotaoEnviar className={botao.secundario}>Adicionar</BotaoEnviar>
        </FormAcao>
      </Cartao>

      <Cartao titulo="Etapas dos funis">
        <p className="mb-4 text-sm text-slate-500">“Alerta” é quantos dias sem contato até o card ficar vermelho. A instrução aparece no topo da coluna para orientar a equipe.</p>
        <div className="space-y-6">
          {FUNIS.map(([funil, nome]) => (
            <div key={funil}>
              <h3 className="mb-2 font-medium text-forte-900">{nome}</h3>
              <div className="space-y-2">
                {(etapas ?? []).filter((e) => e.funil_id === funil).map((e) => (
                  <FormAcao key={e.id} acao={salvarEtapa.bind(null, e.id)} className="grid items-start gap-2 rounded-lg bg-slate-50 p-3 md:grid-cols-[1fr_2.5fr_90px_auto]">
                    <input name="nome" defaultValue={e.nome} className={`${estiloCampo} mt-0`} aria-label="Nome da etapa" />
                    <input name="instrucao" defaultValue={e.instrucao ?? ""} placeholder="Instrução para a equipe" className={`${estiloCampo} mt-0`} aria-label="Instrução" />
                    <input name="dias_alerta" defaultValue={e.dias_alerta ?? ""} placeholder="—" title="Dias sem contato até alertar" className={`${estiloCampo} mt-0`} aria-label="Dias para alerta" />
                    <BotaoEnviar className={botao.secundario}>Salvar</BotaoEnviar>
                  </FormAcao>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Cartao>
    </Conteudo>
  );
}
