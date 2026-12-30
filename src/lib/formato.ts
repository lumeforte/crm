/** Formatação em pt-BR usada em todo o CRM. */
export const brl = (v: number | null | undefined, casas = 0) =>
  (v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: casas, maximumFractionDigits: casas });

export const numero = (v: number | null | undefined, casas = 0) =>
  (v ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

export const data = (v: string | null | undefined) =>
  v ? new Date(v.length === 10 ? `${v}T12:00:00` : v).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—";

export const dataHora = (v: string | null | undefined) =>
  v
    ? new Date(v).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })
    : "—";

export const DIA_MS = 86_400_000;


export const PAPEIS: Record<string, string> = {
  admin: "Administrador",
  gestor: "Gestor de unidade",
  sdr: "SDR (pré-vendas)",
  vendedor: "Vendedor",
  engenharia: "Engenharia",
  posvenda: "Pós-venda",
  financeiro: "Financeiro",
  leitura: "Somente leitura",
};

export const STATUS_DOC: Record<string, { rotulo: string; cor: string }> = {
  rascunho: { rotulo: "Rascunho", cor: "bg-slate-100 text-slate-700" },
  enviado: { rotulo: "Enviado", cor: "bg-lume-50 text-lume-600" },
  assinado: { rotulo: "Assinado", cor: "bg-forte-50 text-forte-700" },
  recusado: { rotulo: "Recusado", cor: "bg-red-50 text-red-700" },
  cancelado: { rotulo: "Cancelado", cor: "bg-slate-100 text-slate-500 line-through" },
};

export const SITUACAO: Record<string, { rotulo: string; cor: string }> = {
  aberto: { rotulo: "Em andamento", cor: "bg-lume-50 text-lume-600" },
  ganho: { rotulo: "Venda fechada", cor: "bg-forte-50 text-forte-700" },
  perdido: { rotulo: "Perdido", cor: "bg-slate-100 text-slate-600" },
};

export const ORIGENS: [string, string][] = [
  ["site", "Site"], ["whatsapp", "WhatsApp"], ["instagram", "Instagram"], ["indicacao", "Indicação"],
  ["anuncio", "Anúncio"], ["loja", "Loja"], ["prospeccao", "Prospecção"], ["outro", "Outro"],
];

export const TIPOS_ATIVIDADE: Record<string, string> = {
  ligacao: "Ligação", whatsapp: "WhatsApp", email: "E-mail", visita: "Visita", reuniao: "Reunião", nota: "Anotação",
};

const UNIDADES = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze",
  "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZENAS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const CENTENAS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

function ate999(n: number): string {
  if (n === 0) return "";
  if (n === 100) return "cem";
  const c = Math.floor(n / 100), r = n % 100;
  const partes: string[] = [];
  if (c) partes.push(CENTENAS[c]);
  if (r < 20) { if (r) partes.push(UNIDADES[r]); }
  else { const d = Math.floor(r / 10), u = r % 10; partes.push(u ? `${DEZENAS[d]} e ${UNIDADES[u]}` : DEZENAS[d]); }
  return partes.join(" e ");
}

function inteiroPorExtenso(n: number): string {
  if (n === 0) return "zero";
  const grupos: [number, string, string][] = [[1e9, "bilhão", "bilhões"], [1e6, "milhão", "milhões"], [1e3, "mil", "mil"], [1, "", ""]];
  const partes: { texto: string; valor: number }[] = [];
  let resto = n;
  for (const [base, sing, plur] of grupos) {
    const q = Math.floor(resto / base);
    resto %= base;
    if (!q) continue;
    const texto = base === 1 ? ate999(q) : base === 1e3 && q === 1 ? "mil" : `${ate999(q)} ${q === 1 ? sing : plur}`;
    partes.push({ texto, valor: q });
  }
  // "e" antes do último grupo quando ele é redondo ou menor que 100: "mil e um", "dois milhões e quinhentos mil"
  return partes.map((p, i) => (i === 0 ? "" : i === partes.length - 1 && (p.valor < 100 || p.valor % 100 === 0) ? " e " : " ") + p.texto).join("");
}

/** Valor em reais por extenso, para contratos. Ex.: 1250,5 → "mil, duzentos e cinquenta reais e cinquenta centavos" */
export function reaisPorExtenso(valor: number): string {
  const inteiro = Math.floor(valor);
  const centavos = Math.round((valor - inteiro) * 100);
  const milhoes = inteiro >= 1e6 && inteiro % 1e6 === 0;
  const reais = inteiro ? `${inteiroPorExtenso(inteiro)}${milhoes ? " de" : ""} ${inteiro === 1 ? "real" : "reais"}` : "";
  const cent = centavos ? `${inteiroPorExtenso(centavos)} ${centavos === 1 ? "centavo" : "centavos"}` : "";
  return [reais, cent].filter(Boolean).join(" e ") || "zero reais";
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export function dataPorExtenso(d: Date) {
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}

/**
 * Lê um número digitado no jeito brasileiro ou no americano:
 * "1.250,50" → 1250.5 · "0,95" → 0.95 · "0.95" → 0.95 · "18000" → 18000 · "18.000" → 18000
 */
export function lerNumero(texto: string | null | undefined): number | null {
  let v = String(texto ?? "").trim().replace(/[R$\s]/g, "");
  if (!v) return null;
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, ""); // "18.000" = dezoito mil
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Número para preencher um campo de formulário: vírgula decimal, sem separador de milhar. */
export const paraCampo = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === "" ? "" : String(v).replace(".", ",");
