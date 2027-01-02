"use client";

import { estiloCampo } from "@/components/ui";
import { gruposParaEtapa, type StatusCompra } from "@/lib/compras";

export type Fornecedor = { id: string; nome: string; tipo: string };

const hoje = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
const paraCampo = (v: unknown) =>
  v === null || v === undefined ? "" : typeof v === "number" ? v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : String(v);

/** Campos que a etapa de destino pede (e os que faltam de etapas anteriores). */
export function CamposEtapa({ destino, valores, fornecedores }: {
  destino: StatusCompra; valores: Record<string, unknown>; fornecedores: Fornecedor[];
}) {
  const grupos = gruposParaEtapa(destino, valores);
  const distribuidoras = [...fornecedores].sort((a, b) => Number(b.tipo === "distribuidora") - Number(a.tipo === "distribuidora") || a.nome.localeCompare(b.nome));
  return (
    <div className="space-y-5">
      {grupos.map((g) => (
        <fieldset key={g.etapa} className="space-y-3">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{g.titulo}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {g.campos.map((c) => {
              const atual = valores[c.nome];
              const inicial = atual ?? (c.tipo === "data" && c.obrigatorio ? hoje() : "");
              return (
                <label key={c.nome} className="block">
                  <span className="text-sm font-medium text-slate-700">{c.rotulo}{c.obrigatorio && <span className="text-red-600"> *</span>}</span>
                  {c.tipo === "fornecedor" ? (
                    <select name={c.nome} defaultValue={paraCampo(inicial)} required={c.obrigatorio} className={estiloCampo}>
                      <option value="">Escolha…</option>
                      {distribuidoras.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                    </select>
                  ) : (
                    <input name={c.nome} type={c.tipo === "data" ? "date" : "text"} inputMode={c.tipo === "valor" ? "decimal" : undefined}
                      defaultValue={paraCampo(inicial)} required={c.obrigatorio} placeholder={c.tipo === "valor" ? "Ex.: 15.800" : undefined}
                      className={estiloCampo} />
                  )}
                  {c.ajuda && <span className="mt-1 block text-xs text-slate-500">{c.ajuda}</span>}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
      {fornecedores.length === 0 && grupos.some((g) => g.etapa === "comprado") && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Nenhuma distribuidora cadastrada. Cadastre em Compras → Kits e fornecedores.
        </p>
      )}
    </div>
  );
}

/** Precisa abrir o formulário antes de mover? (só quando falta algo obrigatório) */
export function precisaFormulario(destino: StatusCompra, valores: Record<string, unknown>) {
  return gruposParaEtapa(destino, valores).some((g) =>
    g.campos.some((c) => c.obrigatorio && (valores[c.nome] === null || valores[c.nome] === undefined || valores[c.nome] === "")));
}
