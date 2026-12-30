import { Suspense } from "react";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { Cabecalho, Conteudo, Cartao, Carregando, Vazio, TabelaSimples, Selo, botao } from "@/components/ui";
import { data, STATUS_DOC } from "@/lib/formato";

export default function PaginaContratos({ searchParams }: PageProps<"/contratos">) {
  return (
    <>
      <Cabecalho titulo="Contratos" subtitulo="Escolha a proposta aprovada e complete só CPF, endereço e pagamento."
        acoes={<>
          <Link href="/contratos/modelos" className={botao.secundario}>Modelos</Link>
          <Link href="/contratos/novo" className={botao.destaque}>Novo contrato</Link>
        </>} />
      <Suspense fallback={<Carregando />}><Lista searchParams={searchParams} /></Suspense>
    </>
  );
}

async function Lista({ searchParams }: Pick<PageProps<"/contratos">, "searchParams">) {
  const filtro = String((await searchParams).status ?? "");
  await usuarioAtual();
  const supabase = await supabaseServer();
  let q = supabase.from("contratos")
    .select("id, numero, status, criado_em, assinado_em, dados, card:cards(id, cliente:clientes(nome)), modelo:contrato_modelos(versao)")
    .order("numero", { ascending: false }).limit(200);
  if (filtro) q = q.eq("status", filtro);
  const { data: contratos } = await q;

  return (
    <Conteudo largo>
      <div className="flex flex-wrap gap-2">
        {[["", "Todos"], ...Object.entries(STATUS_DOC).map(([k, v]) => [k, v.rotulo])].map(([k, r]) => (
          <Link key={k} href={k ? `/contratos?status=${k}` : "/contratos"}
            className={`rounded-full border px-3 py-1 text-sm ${filtro === k ? "border-forte-600 bg-forte-50 font-medium text-forte-700" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"}`}>{r}</Link>
        ))}
      </div>
      <Cartao>
        {contratos?.length ? (
          <TabelaSimples
            cabecalho={["Nº", "Cliente", "Valor", "Criado em", "Assinado em", "Status", ""]}
            linhas={contratos.map((c) => {
              const card = c.card as unknown as { id: string; cliente: { nome: string } | null } | null;
              const s = STATUS_DOC[c.status];
              const d = c.dados as { valor?: { total?: string } };
              return [
                `#${c.numero}`,
                card ? <Link key="c" href={`/cards/${card.id}?aba=contratos`} className="font-medium text-forte-900 hover:underline">{card.cliente?.nome}</Link> : "—",
                d?.valor?.total ?? "—", data(c.criado_em), data(c.assinado_em), <Selo key="s" cor={s.cor}>{s.rotulo}</Selo>,
                <Link key="a" href={`/contratos/${c.id}`} className={botao.link}>Abrir</Link>,
              ];
            })}
          />
        ) : <Vazio>Nenhum contrato {filtro ? "com esse status" : "ainda"}.</Vazio>}
      </Cartao>
    </Conteudo>
  );
}
