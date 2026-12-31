"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { estiloCampo, botao } from "@/components/ui";
import { PADROES_CONTRATO } from "@/lib/contrato-padroes";
import { brl, lerNumero, numero } from "@/lib/formato";
import type { KitOpcao } from "../../propostas/nova/form";
import { contratoRapido, contratoDireto } from "./actions";

const PAGAMENTOS = [
  "À vista via PIX na assinatura do contrato",
  "30% de entrada via PIX e o restante na entrega dos equipamentos",
  "Financiamento bancário aprovado em nome do CONTRATANTE",
  "Cartão de crédito em até 12 parcelas",
];

type Resumo = { cliente: string; proposta: number; sistema: string; geracao: string; valor: string };

/**
 * Contrato rápido. Com proposta: só CPF/CNPJ, endereço e pagamento.
 * Sem proposta (direto): também nome, telefone, placas e valor — tudo numa tela.
 */
export function FormContratoRapido({ propostaId, resumo, cliente = {}, kits = [] }: {
  propostaId: string | null; resumo?: Resumo; cliente?: Record<string, string | null>; kits?: KitOpcao[];
}) {
  const direto = !propostaId;
  const [documento, setDocumento] = useState(cliente.documento ?? "");
  const pj = documento.replace(/\D/g, "").length === 14;
  const [nome, setNome] = useState("");
  const [qtd, setQtd] = useState("");
  const [watts, setWatts] = useState("610");
  const [valor, setValor] = useState("");
  const [inversor, setInversor] = useState("");
  const [kitId, setKitId] = useState("");
  const usarKit = (k: KitOpcao) => {
    setKitId(k.id); setQtd(String(k.qtd_modulos)); setWatts(String(k.modulo_w)); setInversor(k.inversor ?? "");
    if (k.preco_sugerido) setValor(String(k.preco_sugerido).replace(".", ","));
  };
  const kwp = ((lerNumero(qtd) ?? 0) * (lerNumero(watts) ?? 0)) / 1000;
  const resumoVivo: Resumo = resumo ?? {
    cliente: nome || "Cliente novo",
    proposta: 0,
    sistema: kwp ? `${numero(kwp, 2)} kWp · ${qtd} placas de ${watts} W` : "—",
    geracao: "calculada ao gerar",
    valor: lerNumero(valor) ? brl(lerNumero(valor)) : "—",
  };
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [end, setEnd] = useState({
    cep: cliente.cep ?? "", logradouro: cliente.logradouro ?? "", numero: cliente.numero ?? "",
    bairro: cliente.bairro ?? "", cidade: cliente.cidade ?? "", uf: cliente.uf ?? "",
  });
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [pagamento, setPagamento] = useState("");

  async function buscarCep(valor: string) {
    const cep = valor.replace(/\D/g, "");
    if (cep.length !== 8) return;
    setBuscandoCep(true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const d = await r.json();
      if (!d.erro) setEnd((e) => ({ ...e, logradouro: d.logradouro || e.logradouro, bairro: d.bairro || e.bairro, cidade: d.localidade || e.cidade, uf: d.uf || e.uf }));
    } catch { /* sem internet: a pessoa digita */ } finally { setBuscandoCep(false); }
  }

  function enviar(form: FormData) {
    setErro(null);
    iniciar(async () => {
      const r = propostaId ? await contratoRapido(propostaId, form) : await contratoDireto(form);
      if (r.ok && r.id) router.push(`/contratos/${r.id}`);
      else if (!r.ok) setErro(r.erro);
    });
  }

  const campo = (k: keyof typeof end) => ({
    name: k, value: end[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setEnd((x) => ({ ...x, [k]: e.target.value })), className: estiloCampo,
  });

  return (
    <form action={enviar} className="mx-auto grid w-full max-w-6xl gap-6 px-6 pb-12 pt-5 md:px-10 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-6">
        <section className="cartao p-6">
          <Passo n={1} titulo="Dados do cliente" />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {direto && (
              <>
                <Rotulo texto="Nome completo *"><input name="nome" required value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" className={estiloCampo} /></Rotulo>
                <Rotulo texto="Telefone / WhatsApp *"><input name="telefone" required inputMode="tel" className={estiloCampo} placeholder="(11) 99999-9999" /></Rotulo>
              </>
            )}
            <Rotulo texto={direto ? "CPF ou CNPJ *" : "CPF ou CNPJ"}><input name="documento" required={direto} value={documento} onChange={(e) => setDocumento(e.target.value)} inputMode="numeric" className={estiloCampo} placeholder="Só números ou com pontos" /></Rotulo>
            <Rotulo texto="E-mail"><input name="email" type="email" defaultValue={cliente.email ?? ""} className={estiloCampo} placeholder="Opcional" /></Rotulo>
            {pj ? (
              <>
                <Rotulo texto="Representante legal *"><input name="representante_nome" required defaultValue={cliente.representante_nome ?? ""} className={estiloCampo} placeholder="Quem assina pela empresa" /></Rotulo>
                <Rotulo texto="CPF do representante *"><input name="representante_cpf" required defaultValue={cliente.representante_cpf ?? ""} inputMode="numeric" className={estiloCampo} /></Rotulo>
              </>
            ) : (
              <Rotulo texto="RG"><input name="rg" defaultValue={cliente.rg ?? ""} className={estiloCampo} placeholder="Opcional" /></Rotulo>
            )}
          </div>
        </section>

        <section className="cartao p-6">
          <Passo n={2} titulo="Endereço da instalação" />
          <div className="mt-5 grid gap-4 sm:grid-cols-6">
            <Rotulo texto={buscandoCep ? "CEP (buscando…)" : "CEP"} className="sm:col-span-2">
              <input {...campo("cep")} inputMode="numeric" placeholder="00000-000" onBlur={(e) => buscarCep(e.target.value)}
                onChange={(e) => { setEnd((x) => ({ ...x, cep: e.target.value })); if (e.target.value.replace(/\D/g, "").length === 8) buscarCep(e.target.value); }} />
            </Rotulo>
            <Rotulo texto="Rua" className="sm:col-span-3"><input {...campo("logradouro")} /></Rotulo>
            <Rotulo texto="Número"><input {...campo("numero")} /></Rotulo>
            <Rotulo texto="Bairro" className="sm:col-span-3"><input {...campo("bairro")} /></Rotulo>
            <Rotulo texto="Cidade" className="sm:col-span-2"><input {...campo("cidade")} /></Rotulo>
            <Rotulo texto="UF"><input {...campo("uf")} maxLength={2} /></Rotulo>
          </div>
          <p className="mt-3 text-xs text-slate-500">Digite o CEP e o resto se preenche sozinho.</p>
        </section>

        {direto && (
          <section className="cartao p-6">
            <Passo n={3} titulo="Sistema e valor" />
            {kits.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {kits.map((k) => (
                  <button key={k.id} type="button" onClick={() => usarKit(k)}
                    className={`rounded-xl px-3 py-2 text-left text-sm ring-1 transition ${kitId === k.id ? "bg-forte-700 text-white ring-forte-700" : "bg-white text-slate-700 ring-slate-200 hover:bg-areia-50"}`}>
                    <span className="block font-medium">{k.nome}</span>
                    <span className={`block text-xs ${kitId === k.id ? "text-forte-100" : "text-slate-500"}`}>{k.qtd_modulos} × {k.modulo_w} W{k.preco_sugerido ? ` · ${brl(k.preco_sugerido)}` : ""}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <Rotulo texto="Quantidade de placas *"><input name="qtd_modulos" required inputMode="numeric" value={qtd} onChange={(e) => { setQtd(e.target.value); setKitId(""); }} className={estiloCampo} placeholder="Ex.: 10" /></Rotulo>
              <Rotulo texto="Watts por placa *"><input name="potencia_modulo_w" required inputMode="numeric" value={watts} onChange={(e) => setWatts(e.target.value)} className={estiloCampo} /></Rotulo>
              <Rotulo texto="Valor (R$) *"><input name="valor" required inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className={estiloCampo} placeholder="Ex.: 18.500" /></Rotulo>
              <Rotulo texto="Inversor (marca/modelo)" className="sm:col-span-2"><input name="inversor" value={inversor} onChange={(e) => setInversor(e.target.value)} className={estiloCampo} placeholder="Opcional: em branco, fica “definido no projeto técnico”" /></Rotulo>
              <Rotulo texto="Placa (marca/modelo)"><input name="modulo_modelo" className={estiloCampo} placeholder="Opcional" /></Rotulo>
            </div>
          </section>
        )}

        <section className="cartao p-6">
          <Passo n={direto ? 4 : 3} titulo="Pagamento e prazo" />
          <div className="mt-5 flex flex-wrap gap-2">
            {PAGAMENTOS.map((t) => (
              <button key={t} type="button" onClick={() => setPagamento(t)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition ${pagamento === t ? "bg-forte-700 text-white ring-forte-700" : "bg-white text-slate-600 ring-slate-200 hover:bg-areia-50"}`}>
                {t.replace(" do contrato", "").replace(" em nome do CONTRATANTE", "")}
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Rotulo texto="Forma de pagamento *" className="sm:col-span-2">
              <textarea name="forma_pagamento" required rows={2} value={pagamento} onChange={(e) => setPagamento(e.target.value)} className={estiloCampo} placeholder="Escolha uma opção acima ou escreva" />
            </Rotulo>
            <Rotulo texto="Prazo de instalação (dias)"><input name="prazo_instalacao_dias" defaultValue={PADROES_CONTRATO.prazo_instalacao_dias} inputMode="numeric" className={estiloCampo} /></Rotulo>
          </div>
          <details className="mt-5 rounded-xl bg-areia-50 p-4 text-sm">
            <summary className="cursor-pointer font-medium text-forte-700">Garantias, cancelamento e condições (já vêm preenchidos)</summary>
            <div className="mt-4 space-y-4">
              <Rotulo texto="Garantias"><textarea name="garantias" rows={4} defaultValue={PADROES_CONTRATO.garantias} className={estiloCampo} /></Rotulo>
              <Rotulo texto="Desistência e cancelamento"><textarea name="cancelamento" rows={4} defaultValue={PADROES_CONTRATO.cancelamento} className={estiloCampo} /></Rotulo>
              <Rotulo texto="Condições específicas"><textarea name="condicoes_especificas" rows={2} defaultValue={PADROES_CONTRATO.condicoes_especificas} className={estiloCampo} /></Rotulo>
            </div>
          </details>
        </section>
      </div>

      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="rounded-2xl bg-gradient-to-br from-forte-800 to-forte-950 p-6 text-white shadow-lg shadow-forte-900/20">
          <p className="text-sm font-medium text-lume-300">{resumoVivo.proposta ? `Proposta #${resumoVivo.proposta}` : "Contrato direto"}</p>
          <p className="mt-1 truncate text-lg font-semibold">{resumoVivo.cliente}</p>
          <dl className="mt-5 space-y-3.5 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-forte-100/70">Sistema</dt><dd className="text-right font-semibold">{resumoVivo.sistema}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-forte-100/70">Geração</dt><dd className="font-semibold">{resumoVivo.geracao}</dd></div>
          </dl>
          <div className="mt-5 border-t border-white/10 pt-4">
            <p className="text-xs text-forte-100/70">Valor do contrato</p>
            <p className="text-3xl font-semibold tracking-tight">{resumoVivo.valor}</p>
          </div>
        </div>
        {erro && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-100">{erro}</p>}
        <button disabled={enviando} className={`${botao.destaque} mt-4 w-full py-3 text-base`}>{enviando ? "Gerando contrato…" : "Gerar contrato"}</button>
        <p className="mt-2 text-center text-xs text-slate-500">{direto ? "Cria o cliente no funil de Vendas, a proposta e o contrato de uma vez." : "O que ficar em branco aparece destacado no contrato para preencher."}</p>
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
