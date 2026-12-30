import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { Cabecalho, Carregando, botao } from "@/components/ui";
import { BotaoImprimir } from "@/components/botao-imprimir";
import { Marca } from "@/components/marca";
import { brl, numero, data } from "@/lib/formato";
import type { AnoFluxo, Premissas } from "@/lib/solar";

export default function PaginaProposta({ params }: PageProps<"/propostas/[id]">) {
  return <Suspense fallback={<Carregando />}><Proposta params={params} /></Suspense>;
}

type Dados = {
  equipamento?: { modulo?: string; qtd_modulos?: number | null; inversor?: string; qtd_inversores?: number | null };
  premissas: Premissas;
  consumo_kwh_mes?: number | null;
  validade_dias?: number | null;
  observacoes?: string | null;
  resultado: { economiaPrimeiroAno: number; economiaTotal: number; fluxo: AnoFluxo[] };
};

async function Proposta({ params }: Pick<PageProps<"/propostas/[id]">, "params">) {
  const { id } = await params;
  const supabase = await supabaseServer();
  const [{ data: p }, { data: empresa }] = await Promise.all([
    supabase.from("propostas").select("*, card:cards(id, cliente:clientes(nome, cidade, uf))").eq("id", id).maybeSingle(),
    supabase.from("empresa").select("*").eq("id", 1).maybeSingle(),
  ]);
  if (!p) notFound();
  const d = p.dados as Dados;
  const card = p.card as unknown as { id: string; cliente: { nome: string; cidade: string | null; uf: string | null } };
  const fluxo = d.resultado?.fluxo ?? [];
  const marcos = fluxo.filter((f) => [1, 5, 10, 15, 20, 25].includes(f.ano));
  const cobertura = d.consumo_kwh_mes ? Math.round((Number(p.geracao_kwh_mes) / d.consumo_kwh_mes) * 100) : null;
  const validade = new Date(Date.parse(p.criado_em) + (d.validade_dias ?? 10) * 86_400_000).toISOString();

  return (
    <>
      <Cabecalho voltar={`/cards/${card.id}?aba=propostas`} titulo={`Proposta #${p.numero}`} subtitulo={card.cliente.nome}
        acoes={<>
          <Link href={`/contratos/novo?proposta=${p.id}`} className={botao.secundario}>Gerar contrato</Link>
          <BotaoImprimir className={botao.primario} />
        </>} />
      <main className="mx-auto w-full max-w-4xl px-6 pb-12 pt-5 md:px-10 print:max-w-none print:p-0">
        <article className="cartao space-y-8 p-8 md:p-10 print:rounded-none print:shadow-none">
          <header className="flex items-start justify-between border-b border-slate-200 pb-6">
            <div>
              <Marca />
              <p className="mt-2 text-xs text-slate-500">{[empresa?.razao_social, empresa?.cnpj && `CNPJ ${empresa.cnpj}`, empresa?.telefone].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="text-right text-sm">
              <p className="font-semibold text-forte-900">Proposta nº {p.numero}</p>
              <p className="text-slate-500">Emitida em {data(p.criado_em)}</p>
              <p className="text-slate-500">Válida até {data(validade)}</p>
            </div>
          </header>

          <section>
            <p className="text-sm text-slate-500">Preparada para</p>
            <h2 className="text-2xl font-semibold text-forte-900">{card.cliente.nome}</h2>
            {card.cliente.cidade && <p className="text-sm text-slate-600">{card.cliente.cidade}/{card.cliente.uf}</p>}
          </section>

          <section className="grid gap-4 sm:grid-cols-4">
            {[
              ["Potência do sistema", `${numero(p.potencia_kwp, 2)} kWp`],
              ["Geração estimada", `${numero(p.geracao_kwh_mes)} kWh/mês`],
              ["Economia no 1º ano", brl(d.resultado?.economiaPrimeiroAno)],
              ["Retorno do investimento", p.payback_anos ? `${numero(p.payback_anos, 1)} anos` : "—"],
            ].map(([r, v]) => (
              <div key={r} className="rounded-xl bg-forte-50 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-forte-700">{r}</p>
                <p className="mt-1 text-xl font-semibold text-forte-900">{v}</p>
              </div>
            ))}
          </section>
          {cobertura && <p className="text-sm text-slate-600">O sistema cobre cerca de <strong>{cobertura}%</strong> do consumo informado ({numero(d.consumo_kwh_mes)} kWh/mês).</p>}

          <section>
            <h3 className="mb-3 font-semibold text-forte-900">Equipamentos</h3>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                <tr><td className="py-2 text-slate-500">Módulos</td><td className="py-2">{d.equipamento?.modulo ? `${d.equipamento.qtd_modulos ? `${d.equipamento.qtd_modulos} × ` : ""}${d.equipamento.modulo}` : "A definir no projeto"}</td></tr>
                <tr><td className="py-2 text-slate-500">Inversor</td><td className="py-2">{d.equipamento?.inversor ? `${d.equipamento.qtd_inversores ? `${d.equipamento.qtd_inversores} × ` : ""}${d.equipamento.inversor}` : "A definir no projeto"}</td></tr>
                <tr><td className="py-2 text-slate-500">Incluso</td><td className="py-2">Projeto, homologação na distribuidora, estruturas, instalação e monitoramento</td></tr>
              </tbody>
            </table>
          </section>

          <section className="break-inside-avoid">
            <h3 className="mb-3 font-semibold text-forte-900">Economia ao longo dos anos</h3>
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="py-2">Ano</th><th className="py-2">Geração no ano</th><th className="py-2">Economia no ano</th><th className="py-2">Saldo acumulado</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {marcos.map((f) => (
                  <tr key={f.ano}>
                    <td className="py-2">{f.ano}º</td><td className="py-2">{numero(f.geracaoKwh)} kWh</td><td className="py-2">{brl(f.economia)}</td>
                    <td className={`py-2 font-medium ${f.acumulado >= 0 ? "text-forte-700" : "text-slate-500"}`}>{brl(f.acumulado)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-sm text-slate-600">Economia total estimada em {d.premissas.anos_analise} anos: <strong>{brl(d.resultado?.economiaTotal)}</strong>.</p>
          </section>

          <section className="flex items-center justify-between rounded-xl bg-forte-900 p-6 text-white">
            <span className="text-sm text-forte-100">Investimento total</span>
            <span className="text-3xl font-semibold text-lume-400">{brl(p.valor, 2)}</span>
          </section>

          {d.observacoes && <p className="whitespace-pre-wrap text-sm text-slate-700">{d.observacoes}</p>}

          <footer className="border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500">
            Estimativas calculadas com irradiação média de {numero(d.premissas.irradiacao_media_kwh_m2_dia, 2)} kWh/m²/dia, tarifa de {brl(d.premissas.tarifa_kwh, 2)}/kWh,
            perdas do sistema de {Math.round((1 - d.premissas.taxa_desempenho) * 100)}%, reajuste da tarifa de {Math.round(d.premissas.reajuste_tarifa_ano * 100)}% ao ano
            e perda de rendimento dos módulos de {numero(d.premissas.degradacao_modulo_ano * 100, 1)}% ao ano. A geração real varia com o clima, sombreamento,
            limpeza e condições da rede; os valores não constituem garantia de economia. Taxa mínima da distribuidora (custo de disponibilidade) e regras de
            compensação vigentes não estão incluídas na economia.
          </footer>
        </article>
      </main>
    </>
  );
}
