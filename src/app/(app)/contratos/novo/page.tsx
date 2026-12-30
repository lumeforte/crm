import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cabecalho, Carregando, Vazio, botao } from "@/components/ui";
import { supabaseServer } from "@/lib/supabase/server";
import { brl, numero } from "@/lib/formato";
import { FormContratoRapido } from "./form";

export default function PaginaNovoContrato(props: PageProps<"/contratos/novo">) {
  return (
    <>
      <Cabecalho voltar="/contratos" titulo="Novo contrato" subtitulo="Os dados do sistema e o valor vêm da proposta. Complete só o que falta do cliente." />
      <Suspense fallback={<Carregando />}><Conteudo searchParams={props.searchParams} /></Suspense>
    </>
  );
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/contratos/novo">["searchParams"] }) {
  const { proposta: propostaId } = await searchParams;
  const supabase = await supabaseServer();

  if (typeof propostaId !== "string") {
    const { data: propostas } = await supabase.from("propostas")
      .select("id, numero, valor, potencia_kwp, criado_em, card:cards(cliente:clientes(nome))")
      .order("criado_em", { ascending: false }).limit(30);
    return (
      <div className="mx-auto w-full max-w-3xl px-6 pb-12 pt-5 md:px-10">
        <section className="cartao p-6">
          <h2 className="text-[15px] font-semibold text-forte-900">Qual proposta o cliente aprovou?</h2>
          {propostas?.length ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {propostas.map((p) => {
                const nome = (p.card as unknown as { cliente: { nome: string } | null } | null)?.cliente?.nome;
                return (
                  <li key={p.id}>
                    <Link href={`/contratos/novo?proposta=${p.id}`} className="flex items-center justify-between gap-3 rounded-lg px-2 py-3 transition hover:bg-areia-50">
                      <span><span className="font-medium text-forte-900">{nome}</span> <span className="text-sm text-slate-500">· proposta #{p.numero}</span></span>
                      <span className="text-sm text-slate-600">{numero(p.potencia_kwp, 2)} kWp · <strong>{brl(p.valor)}</strong></span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-4"><Vazio>Nenhuma proposta ainda. <Link href="/propostas/nova" className={botao.link}>Criar a primeira</Link></Vazio></div>
          )}
        </section>
      </div>
    );
  }

  const { data: p } = await supabase.from("propostas")
    .select("id, numero, valor, potencia_kwp, geracao_kwh_mes, dados, card:cards(id, cliente:clientes(*))").eq("id", propostaId).maybeSingle();
  if (!p) notFound();
  const card = p.card as unknown as { id: string; cliente: Record<string, string | null> };
  const eq = (p.dados as { equipamento?: { modulo?: string; qtd_modulos?: number; inversor?: string } })?.equipamento ?? {};

  return (
    <FormContratoRapido
      propostaId={p.id}
      resumo={{
        cliente: card.cliente.nome ?? "",
        proposta: p.numero,
        sistema: `${numero(p.potencia_kwp, 2)} kWp${eq.qtd_modulos ? ` · ${numero(eq.qtd_modulos)} placas` : ""}${eq.modulo ? ` (${eq.modulo})` : ""}`,
        geracao: `${numero(p.geracao_kwh_mes)} kWh/mês`,
        valor: brl(p.valor),
      }}
      cliente={card.cliente}
    />
  );
}
