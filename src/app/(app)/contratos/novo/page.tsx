import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cabecalho, Carregando, Vazio, botao } from "@/components/ui";
import { supabaseServer } from "@/lib/supabase/server";
import { brl, numero } from "@/lib/formato";
import { FormContratoRapido } from "./form";
import type { KitOpcao } from "../../propostas/nova/form";
import { usuarioAtual } from "@/lib/auth";

export default function PaginaNovoContrato(props: PageProps<"/contratos/novo">) {
  return (
    <>
      <Cabecalho voltar="/contratos" titulo="Novo contrato" subtitulo="Digite só os dados do cliente, as placas e o valor: o contrato sai pronto." />
      <Suspense fallback={<Carregando />}><Conteudo searchParams={props.searchParams} /></Suspense>
    </>
  );
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/contratos/novo">["searchParams"] }) {
  const { proposta: propostaId } = await searchParams;
  const supabase = await supabaseServer();
  const [eu, { data: empresa }] = await Promise.all([usuarioAtual(), supabase.from("empresa").select("razao_social, cnpj, endereco, cidade, uf").eq("id", 1).maybeSingle()]);
  const faltaEmpresa = !empresa || !empresa.razao_social || !empresa.cnpj || !empresa.endereco || !empresa.cidade || !empresa.uf;
  const aviso = faltaEmpresa && (
    <div className="mx-auto w-full max-w-6xl px-6 pt-5 md:px-10">
      <p role="alert" className="rounded-xl bg-lume-50 px-4 py-3 text-sm text-lume-600 ring-1 ring-lume-100">
        Faltam os dados da Lume Forte (razão social, CNPJ, endereço) que vão em todo contrato.{" "}
        {eu.permissoes.includes("config.editar")
          ? <Link href="/configuracoes" className="font-semibold underline">Preencha uma vez em Configurações → Empresa</Link>
          : "Peça ao administrador para preencher em Configurações → Empresa."}
      </p>
    </div>
  );

  if (typeof propostaId !== "string") {
    const [{ data: propostas }, { data: kits }] = await Promise.all([
      supabase.from("propostas")
        .select("id, numero, valor, potencia_kwp, criado_em, card:cards(cliente:clientes(nome))")
        .order("criado_em", { ascending: false }).limit(30),
      supabase.rpc("kits_para_proposta"),
    ]);
    return (
      <>
        {aviso}
        <FormContratoRapido propostaId={null} kits={(kits ?? []) as KitOpcao[]} />
        <div className="mx-auto w-full max-w-6xl px-6 pb-12 md:px-10">
          <details className="cartao p-6" open={false}>
            <summary className="cursor-pointer text-[15px] font-semibold text-forte-900">Já fez a proposta? Gere o contrato a partir dela</summary>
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
          </details>
        </div>
      </>
    );
  }

  const { data: p } = await supabase.from("propostas")
    .select("id, numero, valor, potencia_kwp, geracao_kwh_mes, dados, card:cards(id, cliente:clientes(*))").eq("id", propostaId).maybeSingle();
  if (!p) notFound();
  const card = p.card as unknown as { id: string; cliente: Record<string, string | null> };
  const eq = (p.dados as { equipamento?: { modulo?: string; qtd_modulos?: number; inversor?: string } })?.equipamento ?? {};

  return (
    <>
    {aviso}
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
    </>
  );
}
