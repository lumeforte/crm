import { Suspense } from "react";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { Cabecalho, Conteudo, Cartao, Carregando, Vazio, TabelaSimples, Selo, botao, estiloCampo } from "@/components/ui";
import { data, SITUACAO } from "@/lib/formato";

export default function PaginaClientes({ searchParams }: PageProps<"/clientes">) {
  return (
    <>
      <Cabecalho titulo="Clientes" subtitulo="Todos os clientes que você pode ver. Para cadastrar, use “Novo cliente” no funil de Leads ou Vendas."
        acoes={<Link href="/funil/leads" className={botao.destaque}>+ Novo cliente</Link>} />
      <Suspense fallback={<Carregando />}><Lista searchParams={searchParams} /></Suspense>
    </>
  );
}

async function Lista({ searchParams }: Pick<PageProps<"/clientes">, "searchParams">) {
  const busca = String((await searchParams).q ?? "").trim();
  const supabase = await supabaseServer();
  let q = supabase.from("clientes")
    .select("id, nome, telefone, email, cidade, uf, criado_em, cards(id, numero, situacao)")
    .is("anonimizado_em", null).order("criado_em", { ascending: false }).limit(300);
  if (busca) {
    const termo = busca.replace(/[%,()]/g, " ");
    q = q.or(`nome.ilike.%${termo}%,telefone.ilike.%${termo}%,email.ilike.%${termo}%,cidade.ilike.%${termo}%`);
  }
  const { data: clientes } = await q;

  return (
    <Conteudo largo>
      <form className="flex max-w-lg gap-2">
        <input name="q" defaultValue={busca} placeholder="Buscar por nome, telefone, e-mail ou cidade" className={`${estiloCampo} mt-0`} />
        <button className={botao.primario}>Buscar</button>
      </form>
      <Cartao>
        {clientes?.length ? (
          <TabelaSimples
            cabecalho={["Cliente", "Telefone", "Cidade", "Cadastro", "Negócios"]}
            linhas={clientes.map((c) => {
              const cards = (c.cards ?? []) as { id: string; numero: number; situacao: string }[];
              const principal = cards[0];
              return [
                principal ? <Link key="n" href={`/cards/${principal.id}`} className="font-medium text-forte-900 hover:underline">{c.nome}</Link> : c.nome,
                c.telefone ?? "—",
                c.cidade ? `${c.cidade}/${c.uf ?? ""}` : "—",
                data(c.criado_em),
                <span key="c" className="flex flex-wrap gap-1">
                  {cards.map((k) => (
                    <Link key={k.id} href={`/cards/${k.id}`}><Selo cor={SITUACAO[k.situacao]?.cor ?? ""}>#{k.numero} {SITUACAO[k.situacao]?.rotulo}</Selo></Link>
                  ))}
                </span>,
              ];
            })}
          />
        ) : <Vazio>{busca ? "Nenhum cliente encontrado." : "Nenhum cliente cadastrado ainda."}</Vazio>}
      </Cartao>
    </Conteudo>
  );
}
