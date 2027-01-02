import { Suspense } from "react";
import { agoraDaRequisicao } from "@/lib/tempo";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { Cabecalho, Carregando } from "@/components/ui";
import { configSupabase } from "@/lib/supabase/config";
import { Quadro, type CardQuadro, type EtapaQuadro } from "./quadro";

const FUNIS_VALIDOS = ["leads", "vendas", "engenharia", "posvenda"];
const NOMES: Record<string, string> = { leads: "Leads", vendas: "Vendas", engenharia: "Engenharia", posvenda: "Pós-venda" };
const DESCRICOES: Record<string, string> = {
  leads: "Primeiro contato e qualificação. Arraste o card para mudar de etapa; clique no nome para abrir a ficha.",
  vendas: "Da visita técnica ao contrato assinado.",
  engenharia: "Projeto, homologação na distribuidora e instalação.",
  posvenda: "Acompanhamento depois que a usina está ligada.",
};

export default function PaginaFunil({ params }: PageProps<"/funil/[funil]">) {
  return (
    <Suspense fallback={<Carregando texto="Carregando o funil…" />}>
      <Conteudo params={params} />
    </Suspense>
  );
}

async function Conteudo({ params }: { params: PageProps<"/funil/[funil]">["params"] }) {
  const { funil } = await params;
  if (!FUNIS_VALIDOS.includes(funil)) notFound();

  const usuario = await usuarioAtual();
  const supabase = await supabaseServer();

  const [{ data: etapas }, { data: posicoes }, { data: motivos }, { data: vendedores }] = await Promise.all([
    supabase.from("etapas").select("id, nome, ordem, tipo, dias_alerta, instrucao").eq("funil_id", funil).order("ordem"),
    supabase
      .from("card_posicoes")
      .select(`etapa_id, entrou_em,
        card:cards!inner(id, numero, valor, responsavel_id, situacao, ultimo_contato_em, agendado_em, origem, conta_luz, potencia_kwp,
          cliente:clientes(nome, telefone),
          responsavel:perfis!cards_responsavel_id_fkey(nome))`)
      .eq("funil_id", funil),
    supabase.from("motivos_perda").select("id, nome").order("ordem"),
    funil === "leads"
      ? supabase.from("perfis").select("id, nome").eq("ativo", true).in("papel", ["vendedor", "gestor", "admin"]).order("nome")
      : Promise.resolve({ data: [] as { id: string; nome: string }[] }),
  ]);

  const cards: CardQuadro[] = (posicoes ?? []).map((p) => {
    const c = p.card as unknown as {
      id: string; numero: number; valor: number | null; responsavel_id: string | null; situacao: string; ultimo_contato_em: string | null;
      agendado_em: string | null; origem: string | null; conta_luz: number | null; potencia_kwp: number | null;
      cliente: { nome: string; telefone: string | null } | null; responsavel: { nome: string } | null;
    };
    return {
      id: c.id,
      numero: c.numero,
      etapaId: p.etapa_id,
      entrouEm: p.entrou_em,
      valor: c.valor,
      situacao: c.situacao,
      ultimoContatoEm: c.ultimo_contato_em,
      agendadoEm: c.agendado_em,
      origem: c.origem,
      contaLuz: c.conta_luz,
      cliente: c.cliente?.nome ?? "Sem nome",
      telefone: c.cliente?.telefone ?? null,
      responsavel: c.responsavel?.nome ?? null,
      responsavelId: c.responsavel_id,
    };
  });

  // Engenharia e Pós-venda: situação da compra do kit em cada card
  if (funil === "engenharia" || funil === "posvenda") {
    const { data: kits } = await supabase.rpc("situacao_kits", { p_cards: cards.map((c) => c.id) });
    const porCard = new Map(((kits ?? []) as { card_id: string; status: string; previsao_entrega: string | null }[]).map((k) => [k.card_id, k]));
    for (const c of cards) {
      const k = porCard.get(c.id);
      if (k && k.status !== "arquivado") c.kit = { status: k.status, previsao: k.previsao_entrega };
    }
  }

  // momento da requisição: base para "dias sem contato" (mesmo valor no servidor e no navegador)
  const agora = await agoraDaRequisicao();
  const podeCriar = (funil === "leads" || funil === "vendas") && !usuario.permissoes.includes("somente.leitura");

  return (
    <>
      <Cabecalho titulo={`Funil de ${NOMES[funil]}`} subtitulo={DESCRICOES[funil]} />
      <Quadro
        supabaseUrl={configSupabase().url}
        supabaseChave={configSupabase().chave}
        funil={funil}
        etapas={(etapas ?? []) as EtapaQuadro[]}
        cards={cards}
        motivos={motivos ?? []}
        vendedores={vendedores ?? []}
        usuarioId={usuario.id}
        podeCriar={podeCriar}
        somenteLeitura={usuario.permissoes.includes("somente.leitura")}
        agora={agora}
      />
    </>
  );
}
