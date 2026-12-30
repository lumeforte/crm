import { Suspense } from "react";
import { Cabecalho, Carregando, SemPermissao } from "@/components/ui";
import { usuarioAtual } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { PREMISSAS_PADRAO, type Premissas } from "@/lib/solar";
import { FormPropostaRapida, type KitOpcao } from "./form";

export default function PaginaNovaProposta(props: PageProps<"/propostas/nova">) {
  return (
    <>
      <Cabecalho voltar="/propostas" titulo="Nova proposta" subtitulo="Preencha o cliente, as placas e o valor. A proposta sai pronta para imprimir ou mandar em PDF." />
      <Suspense fallback={<Carregando />}><Conteudo searchParams={props.searchParams} /></Suspense>
    </>
  );
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/propostas/nova">["searchParams"] }) {
  const { card } = await searchParams;
  const eu = await usuarioAtual();
  if (eu.permissoes.includes("somente.leitura")) return <div className="px-6 md:px-10"><SemPermissao /></div>;

  const supabase = await supabaseServer();
  const [{ data: cfg }, { data: cards }, { data: kits }] = await Promise.all([
    supabase.from("config").select("valor").eq("chave", "premissas_solar").maybeSingle(),
    supabase.from("cards").select("id, numero, conta_luz, cliente:clientes(nome, telefone)")
      .eq("situacao", "aberto").order("criado_em", { ascending: false }).limit(300),
    supabase.rpc("kits_para_proposta"),
  ]);
  const premissas: Premissas = { ...PREMISSAS_PADRAO, ...((cfg?.valor as Partial<Premissas>) ?? {}) };
  const clientes = (cards ?? []).map((c) => {
    const cl = c.cliente as unknown as { nome: string; telefone: string | null } | null;
    return { id: c.id, numero: c.numero, nome: cl?.nome ?? "Sem nome", telefone: cl?.telefone ?? null, contaLuz: c.conta_luz };
  });
  const inicial = typeof card === "string" && clientes.some((c) => c.id === card) ? card : null;

  return <FormPropostaRapida premissas={premissas} clientes={clientes} cardInicial={inicial} kits={(kits ?? []) as KitOpcao[]} />;
}
