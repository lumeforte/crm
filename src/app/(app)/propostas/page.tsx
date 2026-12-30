import { Suspense } from "react";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { Cabecalho, Conteudo, Cartao, Carregando, Vazio, TabelaSimples, botao } from "@/components/ui";
import { brl, numero, data } from "@/lib/formato";

export default function PaginaPropostas() {
  return (
    <>
      <Cabecalho titulo="Propostas" subtitulo="Monte uma proposta em menos de um minuto: cliente, placas e valor."
        acoes={<Link href="/propostas/nova" className={botao.destaque}>Nova proposta</Link>} />
      <Suspense fallback={<Carregando />}><Lista /></Suspense>
    </>
  );
}

async function Lista() {
  const supabase = await supabaseServer();
  const { data: propostas } = await supabase
    .from("propostas")
    .select("id, numero, potencia_kwp, valor, geracao_kwh_mes, payback_anos, criado_em, card:cards(id, numero, cliente:clientes(nome))")
    .order("numero", { ascending: false })
    .limit(200);

  return (
    <Conteudo largo>
      <Cartao>
        {propostas?.length ? (
          <TabelaSimples
            cabecalho={["Nº", "Cliente", "Data", "Potência", "Geração", "Payback", "Valor", ""]}
            linhas={propostas.map((p) => {
              const card = p.card as unknown as { id: string; cliente: { nome: string } | null } | null;
              return [
                `#${p.numero}`,
                card ? <Link key="c" href={`/cards/${card.id}?aba=propostas`} className="font-medium text-forte-900 hover:underline">{card.cliente?.nome}</Link> : "—",
                data(p.criado_em), `${numero(p.potencia_kwp, 2)} kWp`, `${numero(p.geracao_kwh_mes)} kWh/mês`,
                p.payback_anos ? `${numero(p.payback_anos, 1)} anos` : "—", brl(p.valor),
                <Link key="a" href={`/propostas/${p.id}`} className={botao.link}>Abrir</Link>,
              ];
            })}
          />
        ) : <Vazio>Nenhuma proposta ainda.</Vazio>}
      </Cartao>
    </Conteudo>
  );
}
