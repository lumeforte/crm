"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { calcularProposta, potenciaParaConsumo, type Premissas } from "@/lib/solar";
import { brl, lerNumero, numero, ORIGENS } from "@/lib/formato";
import { estiloCampo, botao } from "@/components/ui";
import { Icone } from "@/components/icone";
import { propostaRapida } from "../actions";

export type KitOpcao = { id: string; nome: string; qtd_modulos: number; modulo_w: number; modulo: string | null; inversor: string | null; preco_sugerido: number | null };
type ClienteOpcao = { id: string; numero: number; nome: string; telefone: string | null; contaLuz: number | null };

/** Proposta em uma tela, com os números calculados enquanto a pessoa digita. */
export function FormPropostaRapida({ premissas, clientes, cardInicial, kits = [] }: {
  premissas: Premissas; clientes: ClienteOpcao[]; cardInicial: string | null; kits?: KitOpcao[];
}) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  const [modo, setModo] = useState<"novo" | "existente">(cardInicial ? "existente" : clientes.length ? "novo" : "novo");
  const [cardId, setCardId] = useState(cardInicial ?? "");
  const [busca, setBusca] = useState("");
  const escolhido = clientes.find((c) => c.id === cardId) ?? null;

  const [contaLuz, setContaLuz] = useState(escolhido?.contaLuz ? String(escolhido.contaLuz).replace(".", ",") : "");
  const [qtd, setQtd] = useState("");
  const [watts, setWatts] = useState("610");
  const [valor, setValor] = useState("");
  const [modeloPlaca, setModeloPlaca] = useState("");
  const [inversor, setInversor] = useState("");
  const [kitId, setKitId] = useState("");
  const usarKit = (k: KitOpcao) => {
    setKitId(k.id); setQtd(String(k.qtd_modulos)); setWatts(String(k.modulo_w));
    setModeloPlaca(k.modulo ?? ""); setInversor(k.inversor ?? "");
    if (k.preco_sugerido) setValor(String(k.preco_sugerido).replace(".", ","));
  };
  const [tarifa, setTarifa] = useState(String(premissas.tarifa_kwh).replace(".", ","));

  const n = {
    qtd: lerNumero(qtd) ?? 0,
    watts: lerNumero(watts) ?? 0,
    valor: lerNumero(valor) ?? 0,
    conta: lerNumero(contaLuz) ?? 0,
    tarifa: lerNumero(tarifa) ?? premissas.tarifa_kwh,
  };
  const p: Premissas = { ...premissas, tarifa_kwh: n.tarifa };
  const kwp = (n.qtd * n.watts) / 1000;
  const consumo = n.conta && n.tarifa ? n.conta / n.tarifa : 0;
  const sugestaoPlacas = consumo && n.watts ? Math.ceil((potenciaParaConsumo(consumo, p) * 1000) / n.watts) : 0;
  const r = useMemo(() => (kwp > 0 && n.valor > 0 ? calcularProposta(kwp, n.valor, p) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kwp, n.valor, n.tarifa]);
  const cobertura = r && consumo ? Math.round((r.geracaoMensalKwh / consumo) * 100) : null;

  const filtrados = useMemo(() => {
    const t = busca.trim().toLowerCase();
    const lista = t ? clientes.filter((c) => `${c.nome} ${c.telefone ?? ""} ${c.numero}`.toLowerCase().includes(t)) : clientes;
    return lista.slice(0, 8);
  }, [busca, clientes]);

  function enviar(form: FormData) {
    setErro(null);
    if (modo === "existente") form.set("card_id", cardId);
    form.set("consumo_kwh", consumo ? String(Math.round(consumo)) : "");
    iniciar(async () => {
      const res = await propostaRapida(form);
      if (res.ok && res.id) router.push(`/propostas/${res.id}`);
      else if (!res.ok) setErro(res.erro);
    });
  }

  return (
    <form action={enviar} className="mx-auto grid w-full max-w-6xl gap-6 px-6 pb-12 pt-5 md:px-10 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-6">
        {/* 1. Cliente */}
        <section className="cartao p-6">
          <Passo n={1} titulo="Cliente" />
          <div className="mt-4 inline-flex rounded-xl bg-areia-100 p-1 text-sm font-medium">
            {(["novo", "existente"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setModo(m)}
                className={`rounded-lg px-4 py-1.5 transition ${modo === m ? "bg-white text-forte-900 shadow-sm" : "text-slate-500 hover:text-forte-700"}`}>
                {m === "novo" ? "Cliente novo" : "Já cadastrado"}
              </button>
            ))}
          </div>

          {modo === "novo" ? (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Rotulo texto="Nome do cliente *"><input name="nome" required className={estiloCampo} autoComplete="off" /></Rotulo>
              <Rotulo texto="Telefone / WhatsApp *"><input name="telefone" type="tel" required className={estiloCampo} /></Rotulo>
              <Rotulo texto="Origem">
                <select name="origem" className={estiloCampo} defaultValue="">
                  <option value="">Selecione</option>
                  {ORIGENS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select>
              </Rotulo>
              <Rotulo texto="Conta de luz média (R$/mês)">
                <input name="conta_luz" inputMode="decimal" value={contaLuz} onChange={(e) => setContaLuz(e.target.value)} className={estiloCampo} placeholder="Ex.: 450" />
              </Rotulo>
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {escolhido ? (
                <div className="flex items-center gap-3 rounded-xl bg-forte-50 px-4 py-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-xs font-bold text-forte-700">
                    {escolhido.nome.split(/\s+/).slice(0, 2).map((x) => x[0]).join("").toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-forte-900">{escolhido.nome}</p>
                    <p className="text-xs text-slate-500">#{escolhido.numero}{escolhido.telefone ? ` · ${escolhido.telefone}` : ""}</p>
                  </div>
                  <button type="button" onClick={() => setCardId("")} className={botao.link}>Trocar</button>
                </div>
              ) : (
                <>
                  <label className="relative block">
                    <span className="sr-only">Buscar cliente</span>
                    <Icone nome="busca" className="pointer-events-none absolute left-3 top-1/2 mt-0.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, telefone ou nº" className={`${estiloCampo} pl-9`} autoFocus />
                  </label>
                  <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl ring-1 ring-slate-100">
                    {filtrados.map((c) => (
                      <li key={c.id}>
                        <button type="button" onClick={() => { setCardId(c.id); if (c.contaLuz) setContaLuz(String(c.contaLuz).replace(".", ",")); }}
                          className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition hover:bg-areia-50">
                          <span className="font-medium text-forte-900">{c.nome}</span>
                          <span className="text-xs text-slate-400">#{c.numero}</span>
                        </button>
                      </li>
                    ))}
                    {filtrados.length === 0 && <li className="px-4 py-3 text-sm text-slate-500">Nenhum cliente encontrado.</li>}
                  </ul>
                </>
              )}
              <Rotulo texto="Conta de luz média (R$/mês)">
                <input inputMode="decimal" value={contaLuz} onChange={(e) => setContaLuz(e.target.value)} className={estiloCampo} placeholder="Ex.: 450" />
              </Rotulo>
            </div>
          )}
        </section>

        {/* 2. Sistema */}
        <section className="cartao p-6">
          <Passo n={2} titulo="Sistema" />
          {kits.length > 0 && (
            <div className="mt-5">
              <p className="text-sm font-medium text-slate-700">Usar um kit pronto</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {kits.map((k) => (
                  <button key={k.id} type="button" onClick={() => usarKit(k)}
                    className={`rounded-xl px-3 py-2 text-left text-sm ring-1 transition ${kitId === k.id ? "bg-forte-700 text-white ring-forte-700" : "bg-white text-slate-700 ring-slate-200 hover:bg-areia-50"}`}>
                    <span className="block font-medium">{k.nome}</span>
                    <span className={`block text-xs ${kitId === k.id ? "text-forte-100" : "text-slate-500"}`}>
                      {k.qtd_modulos} × {k.modulo_w} W{k.preco_sugerido ? ` · ${brl(k.preco_sugerido)}` : ""}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <Rotulo texto="Quantidade de placas *">
              <input name="qtd_modulos" inputMode="numeric" required value={qtd} onChange={(e) => { setQtd(e.target.value); setKitId(""); }} className={estiloCampo} placeholder="Ex.: 10" />
            </Rotulo>
            <Rotulo texto="Watts por placa *">
              <input name="potencia_modulo_w" inputMode="numeric" required value={watts} onChange={(e) => setWatts(e.target.value)} className={estiloCampo} />
            </Rotulo>
            <div className="flex flex-col justify-end">
              <p className="text-sm text-slate-500">Potência total</p>
              <p className="mt-1 text-xl font-semibold text-forte-900">{kwp ? `${numero(kwp, 2)} kWp` : "—"}</p>
            </div>
            <Rotulo texto="Marca/modelo da placa" className="sm:col-span-2"><input name="modulo_modelo" value={modeloPlaca} onChange={(e) => setModeloPlaca(e.target.value)} className={estiloCampo} placeholder="Opcional" /></Rotulo>
            <span className="hidden sm:block" />
            <Rotulo texto="Inversor (marca/modelo)" className="sm:col-span-2"><input name="inversor" value={inversor} onChange={(e) => setInversor(e.target.value)} className={estiloCampo} placeholder="Opcional" /></Rotulo>
            <Rotulo texto="Qtd. inversores"><input name="qtd_inversores" inputMode="numeric" defaultValue="1" className={estiloCampo} /></Rotulo>
          </div>
          {sugestaoPlacas > 0 && (
            <button type="button" onClick={() => setQtd(String(sugestaoPlacas))}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-lume-50 px-3 py-2 text-sm text-lume-600 ring-1 ring-lume-100 transition hover:bg-lume-100">
              <Icone nome="sol" className="h-4 w-4" />
              Para a conta de {brl(n.conta)} (~{numero(consumo)} kWh/mês), use <strong>{sugestaoPlacas} placas</strong>. Clique para usar.
            </button>
          )}
        </section>

        {/* 3. Valor */}
        <section className="cartao p-6">
          <Passo n={3} titulo="Valor e condições" />
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <Rotulo texto="Valor (R$) *">
              <input name="valor" inputMode="decimal" required value={valor} onChange={(e) => setValor(e.target.value)} className={estiloCampo} placeholder="Ex.: 18.500" />
            </Rotulo>
            <Rotulo texto="Validade (dias)"><input name="validade_dias" inputMode="numeric" defaultValue="10" className={estiloCampo} /></Rotulo>
            <Rotulo texto="Tarifa (R$/kWh)">
              <input name="tarifa_kwh" inputMode="decimal" value={tarifa} onChange={(e) => setTarifa(e.target.value)} className={estiloCampo} />
            </Rotulo>
            <Rotulo texto="Observações para o cliente" className="sm:col-span-3">
              <textarea name="observacoes" rows={2} className={estiloCampo} placeholder="Ex.: inclui homologação na distribuidora e monitoramento pelo app." />
            </Rotulo>
          </div>
        </section>
      </div>

      {/* Prévia */}
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-forte-800 to-forte-950 p-6 text-white shadow-lg shadow-forte-900/20">
          <p className="text-sm font-medium text-lume-300">Prévia da proposta</p>
          <p className="mt-1 truncate text-lg font-semibold">{modo === "existente" ? escolhido?.nome ?? "Escolha o cliente" : "Cliente novo"}</p>
          <dl className="mt-5 space-y-3.5 text-sm">
            <Linha rotulo="Sistema" valor={kwp ? `${numero(kwp, 2)} kWp · ${numero(n.qtd)} placas` : "—"} />
            <Linha rotulo="Geração estimada" valor={r ? `${numero(r.geracaoMensalKwh)} kWh/mês` : "—"} />
            {cobertura != null && <Linha rotulo="Cobre do consumo" valor={`${cobertura}%`} destaque={cobertura < 90 ? "alerta" : undefined} />}
            <Linha rotulo="Economia no 1º ano" valor={r ? brl(r.economiaPrimeiroAno) : "—"} />
            <Linha rotulo="Retorno do investimento" valor={r?.paybackAnos != null ? `${numero(r.paybackAnos, 1)} anos` : "—"} />
            <Linha rotulo={`Economia em ${premissas.anos_analise} anos`} valor={r ? brl(r.economiaTotal) : "—"} />
          </dl>
          <div className="mt-5 border-t border-white/10 pt-4">
            <p className="text-xs text-forte-100/70">Investimento</p>
            <p className="text-3xl font-semibold tracking-tight">{n.valor ? brl(n.valor) : "R$ —"}</p>
            {kwp > 0 && n.valor > 0 && <p className="text-xs text-forte-100/70">{brl(n.valor / (kwp * 1000), 2)} por Wp</p>}
          </div>
        </div>
        {erro && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-100">{erro}</p>}
        <button disabled={enviando || (modo === "existente" && !cardId)} className={`${botao.destaque} mt-4 w-full py-3 text-base`}>
          {enviando ? "Gerando proposta…" : "Gerar proposta"}
        </button>
        <p className="mt-2 text-center text-xs text-slate-500">Considera {Math.round((1 - premissas.taxa_desempenho) * 100)}% de perdas, reajuste da tarifa e desgaste das placas.</p>
      </aside>
    </form>
  );
}

function Passo({ n, titulo }: { n: number; titulo: string }) {
  return (
    <h2 className="flex items-center gap-3 text-[15px] font-semibold text-forte-900">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-lume-400 text-xs font-bold text-forte-900">{n}</span>
      {titulo}
    </h2>
  );
}

function Rotulo({ texto, children, className = "" }: { texto: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="text-sm font-medium text-slate-700">{texto}</span>
      {children}
    </label>
  );
}

function Linha({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: "alerta" }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-forte-100/70">{rotulo}</dt>
      <dd className={`text-right font-semibold ${destaque === "alerta" ? "text-lume-300" : ""}`}>{valor}</dd>
    </div>
  );
}
