// Etapas do funil de compras e o que cada uma exige (o banco confere as mesmas regras).

export type StatusCompra = "a_comprar" | "cotando" | "comprado" | "faturado" | "em_transito" | "recebido" | "arquivado";

export const ETAPAS_COMPRA: { id: StatusCompra; nome: string; dica: string; cor: string }[] = [
  { id: "a_comprar", nome: "A comprar", dica: "Venda fechada. Confira o sistema vendido e peça preço às distribuidoras.", cor: "bg-slate-400" },
  { id: "cotando", nome: "Em cotação", dica: "Compare pelo menos duas distribuidoras antes de fechar.", cor: "bg-violet-500" },
  { id: "comprado", nome: "Pedido feito", dica: "Aguardando a distribuidora faturar.", cor: "bg-sky-500" },
  { id: "faturado", nome: "Faturado", dica: "Nota fiscal emitida. Aguardando despacho.", cor: "bg-teal-500" },
  { id: "em_transito", nome: "Em trânsito", dica: "Acompanhe o rastreio e combine o recebimento.", cor: "bg-fuchsia-500" },
  { id: "recebido", nome: "Entregue", dica: "Kit entregue. A Engenharia já pode agendar a instalação.", cor: "bg-emerald-500" },
];

export const ROTULO_COMPRA: Record<string, string> = {
  ...Object.fromEntries(ETAPAS_COMPRA.map((e) => [e.id, e.nome])),
  arquivado: "Arquivado",
};

export const COR_COMPRA: Record<string, string> = {
  a_comprar: "bg-slate-100 text-slate-700", cotando: "bg-violet-50 text-violet-700", comprado: "bg-sky-50 text-sky-700",
  faturado: "bg-teal-50 text-teal-700", em_transito: "bg-fuchsia-50 text-fuchsia-700", recebido: "bg-emerald-50 text-emerald-700",
  arquivado: "bg-slate-100 text-slate-500",
};

export type CampoCompra = {
  nome: string; rotulo: string; tipo: "texto" | "data" | "valor" | "fornecedor"; obrigatorio?: boolean; ajuda?: string;
};

/** Campos que cada etapa pede ao chegar nela. */
export const CAMPOS_ETAPA: Partial<Record<StatusCompra, { titulo: string; campos: CampoCompra[] }>> = {
  comprado: {
    titulo: "Pedido na distribuidora",
    campos: [
      { nome: "fornecedor_id", rotulo: "Distribuidora", tipo: "fornecedor", obrigatorio: true },
      { nome: "valor", rotulo: "Valor do pedido (R$)", tipo: "valor", obrigatorio: true },
      { nome: "pedido_em", rotulo: "Data do pedido", tipo: "data", obrigatorio: true },
      { nome: "pedido_numero", rotulo: "Nº do pedido", tipo: "texto" },
      { nome: "vencimento", rotulo: "Vencimento do pagamento", tipo: "data", ajuda: "Preenchido, entra sozinho em Contas a pagar." },
    ],
  },
  faturado: {
    titulo: "Faturamento",
    campos: [
      { nome: "nf_numero", rotulo: "Nº da nota fiscal", tipo: "texto", obrigatorio: true },
      { nome: "faturado_em", rotulo: "Data do faturamento", tipo: "data", obrigatorio: true },
    ],
  },
  em_transito: {
    titulo: "Despacho",
    campos: [
      { nome: "despachado_em", rotulo: "Data do despacho", tipo: "data", obrigatorio: true },
      { nome: "transportadora", rotulo: "Transportadora", tipo: "texto" },
      { nome: "rastreio", rotulo: "Código de rastreio", tipo: "texto" },
      { nome: "previsao_entrega", rotulo: "Previsão de entrega", tipo: "data" },
    ],
  },
  recebido: {
    titulo: "Entrega",
    campos: [{ nome: "recebido_em", rotulo: "Data da entrega", tipo: "data", obrigatorio: true }],
  },
};

export const ORDEM_COMPRA: StatusCompra[] = ETAPAS_COMPRA.map((e) => e.id);

export const etapaAnterior = (s: StatusCompra): StatusCompra | null => {
  const i = ORDEM_COMPRA.indexOf(s);
  return i > 0 ? ORDEM_COMPRA[i - 1] : null;
};
export const proximaEtapa = (s: StatusCompra): StatusCompra | null => {
  const i = ORDEM_COMPRA.indexOf(s);
  return i >= 0 && i < ORDEM_COMPRA.length - 1 ? ORDEM_COMPRA[i + 1] : null;
};

/**
 * Grupos de campos a pedir para levar o pedido até `destino`: os da própria etapa
 * e os de etapas anteriores que ainda estão faltando (ex.: pular direto para Entregue).
 */
export function gruposParaEtapa(destino: StatusCompra, atual: Record<string, unknown>) {
  const ate = ORDEM_COMPRA.indexOf(destino);
  const grupos: { etapa: StatusCompra; titulo: string; campos: CampoCompra[] }[] = [];
  for (const etapa of ORDEM_COMPRA.slice(0, ate + 1)) {
    const g = CAMPOS_ETAPA[etapa];
    if (!g) continue;
    const falta = g.campos.some((c) => c.obrigatorio && (atual[c.nome] === null || atual[c.nome] === undefined || atual[c.nome] === ""));
    if (etapa === destino || falta) grupos.push({ etapa, ...g });
  }
  return grupos;
}

export const CATEGORIAS_MATERIAL: [string, string][] = [
  ["estrutura", "Estrutura / fixação"], ["eletrica", "Material elétrico"], ["ferramentas", "Ferramentas e EPI"],
  ["frete", "Frete"], ["mao_de_obra", "Mão de obra / prestador"], ["outros", "Outros"],
];

export const TIPOS_FORNECEDOR: [string, string][] = [
  ["distribuidora", "Distribuidora de kits"], ["prestador", "Prestador de serviço"], ["material", "Loja de materiais"], ["outro", "Outro"],
];
