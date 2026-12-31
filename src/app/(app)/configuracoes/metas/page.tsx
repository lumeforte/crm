import { Suspense } from "react";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { agoraDaRequisicao } from "@/lib/tempo";
import { Cabecalho, Conteudo, Cartao, Carregando, SemPermissao, botao, estiloCampo } from "@/components/ui";
import { FormAcao, BotaoEnviar } from "@/components/form-acao";
import { brl, paraCampo } from "@/lib/formato";
import { salvarMetasMes } from "./actions";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export default function PaginaMetas(props: PageProps<"/configuracoes/metas">) {
  return (
    <>
      <Cabecalho voltar="/configuracoes" titulo="Metas por mês" subtitulo="Meses fortes e fracos com metas diferentes, para toda a empresa ou para cada unidade." />
      <Suspense fallback={<Carregando />}><Metas searchParams={props.searchParams} /></Suspense>
    </>
  );
}

async function Metas({ searchParams }: { searchParams: PageProps<"/configuracoes/metas">["searchParams"] }) {
  const eu = await usuarioAtual();
  if (!eu.permissoes.includes("config.editar")) return <Conteudo><SemPermissao /></Conteudo>;
  const { unidade } = await searchParams;
  const supabase = await supabaseServer();
  const agora = new Date((await agoraDaRequisicao()) - 3 * 3600_000);
  const meses = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() + i, 1)).toISOString().slice(0, 7));

  const [{ data: unidades }, { data: cfg }] = await Promise.all([
    supabase.from("unidades").select("id, nome").order("nome"),
    supabase.from("config").select("valor").eq("chave", "metas").maybeSingle(),
  ]);
  const escolhida = (unidades ?? []).find((u) => u.id === unidade) ?? null;
  let q = supabase.from("metas_mes").select("mes, unidade_id, faturamento_unidade, faturamento_vendedor").in("mes", meses);
  q = escolhida ? q.or(`unidade_id.eq.${escolhida.id},unidade_id.is.null`) : q.is("unidade_id", null);
  const { data: linhas } = await q;
  const padrao = (cfg?.valor ?? {}) as { faturamento_mensal_unidade?: number; faturamento_mensal_vendedor?: number };
  const deste = (mes: string) => (linhas ?? []).find((l) => l.mes === mes && (escolhida ? l.unidade_id === escolhida.id : l.unidade_id === null));
  const geral = (mes: string) => (linhas ?? []).find((l) => l.mes === mes && l.unidade_id === null);

  return (
    <Conteudo largo>
      <div className="flex flex-wrap gap-2">
        <Link href="/configuracoes/metas" className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ${!escolhida ? "bg-forte-700 text-white ring-forte-700" : "bg-white text-slate-600 ring-slate-200 hover:bg-areia-50"}`}>Todas as unidades</Link>
        {(unidades ?? []).map((u) => (
          <Link key={u.id} href={`/configuracoes/metas?unidade=${u.id}`} className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ${escolhida?.id === u.id ? "bg-forte-700 text-white ring-forte-700" : "bg-white text-slate-600 ring-slate-200 hover:bg-areia-50"}`}>{u.nome}</Link>
        ))}
      </div>

      <Cartao titulo={escolhida ? `Metas da unidade ${escolhida.nome}` : "Metas para todas as unidades"}>
        <FormAcao acao={salvarMetasMes.bind(null, escolhida?.id ?? null)} className="space-y-4">
          <div className="-mx-6 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-slate-500">
                <tr><th className="px-6 py-2 text-left font-medium">Mês</th><th className="px-3 py-2 text-left font-medium">Faturamento da unidade (R$)</th><th className="px-6 py-2 text-left font-medium">Faturamento por vendedor (R$)</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {meses.map((mes) => {
                  const [a, m] = mes.split("-").map(Number);
                  const l = deste(mes);
                  const cima = escolhida ? geral(mes) : null;
                  const phU = cima?.faturamento_unidade ?? padrao.faturamento_mensal_unidade;
                  const phV = cima?.faturamento_vendedor ?? padrao.faturamento_mensal_vendedor;
                  return (
                    <tr key={mes}>
                      <td className="whitespace-nowrap px-6 py-2 font-medium text-forte-900">{MESES[m - 1]} {a}<input type="hidden" name="mes" value={mes} /></td>
                      <td className="px-3 py-2"><input name={`u_${mes}`} defaultValue={l?.faturamento_unidade != null ? paraCampo(Number(l.faturamento_unidade)) : ""} placeholder={phU ? `${brl(Number(phU))} (padrão)` : "—"} inputMode="decimal" className={`${estiloCampo} mt-0`} /></td>
                      <td className="px-6 py-2"><input name={`v_${mes}`} defaultValue={l?.faturamento_vendedor != null ? paraCampo(Number(l.faturamento_vendedor)) : ""} placeholder={phV ? `${brl(Number(phV))} (padrão)` : "—"} inputMode="decimal" className={`${estiloCampo} mt-0`} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">
            Em branco vale a meta {escolhida ? "de todas as unidades (ou a padrão)" : "padrão de Configurações → Metas"}, mostrada em cinza. A meta da unidade é a mínima que ela deve bater no mês.
          </p>
          <div className="flex justify-end"><BotaoEnviar className={botao.primario}>Salvar metas</BotaoEnviar></div>
        </FormAcao>
      </Cartao>
    </Conteudo>
  );
}
