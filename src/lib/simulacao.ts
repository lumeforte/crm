/**
 * Simulação rápida de energia solar para o site (Catalão e região, GO).
 * São estimativas para o visitante ter uma ideia; o valor final sai da visita técnica.
 * Ajuste as premissas aqui quando a tarifa ou os preços mudarem.
 */
export const PREMISSAS = {
  tarifa: 0.95, // R$ por kWh com impostos (Equatorial Goiás, residencial, aproximado)
  horasSol: 5.3, // horas de sol pleno por dia na região de Catalão (média anual)
  rendimento: 0.78, // perdas de calor, sujeira, cabos e inversor
  potenciaPlaca: 0.61, // kWp por placa
  areaPlaca: 2.7, // m² por placa, já com espaçamento
  sobraMinima: 50, // R$ que continuam na conta (taxa mínima, iluminação pública, fio B)
  sobraPercentual: 0.12,
} as const;

export type TipoImovel = "residencial" | "comercial" | "rural" | "industrial";

function precoPorKwp(kwp: number) {
  if (kwp < 5) return 3900;
  if (kwp < 15) return 3500;
  if (kwp < 50) return 3100;
  return 2800;
}

export function simular(contaMensal: number) {
  const conta = Math.max(0, contaMensal || 0);
  const consumo = conta / PREMISSAS.tarifa; // kWh/mês
  const kwpIdeal = consumo / (PREMISSAS.horasSol * 30 * PREMISSAS.rendimento);
  const placas = Math.max(1, Math.ceil(kwpIdeal / PREMISSAS.potenciaPlaca));
  const kwp = placas * PREMISSAS.potenciaPlaca;
  const contaDepois = Math.min(conta, Math.max(PREMISSAS.sobraMinima, conta * PREMISSAS.sobraPercentual));
  const economiaMes = Math.max(0, conta - contaDepois);
  const investimento = kwp * precoPorKwp(kwp);
  const retornoAnos = economiaMes > 0 ? investimento / (economiaMes * 12) : 0;
  return {
    consumo,
    kwp,
    placas,
    area: placas * PREMISSAS.areaPlaca,
    geracaoMes: kwp * PREMISSAS.horasSol * 30 * PREMISSAS.rendimento,
    contaDepois,
    economiaMes,
    economiaAno: economiaMes * 12,
    economia25: economiaMes * 12 * 25,
    percentual: conta > 0 ? economiaMes / conta : 0,
    investimentoMin: investimento * 0.9,
    investimentoMax: investimento * 1.1,
    retornoAnos,
  };
}

export const brl = (v: number, casas = 0) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: casas, minimumFractionDigits: casas });
export const num = (v: number, casas = 0) =>
  v.toLocaleString("pt-BR", { maximumFractionDigits: casas, minimumFractionDigits: casas });
