"use client";

import { useState, useTransition } from "react";
import { estiloCampo, botao } from "@/components/ui";
import { gerarChaveLeads } from "./actions";

/** Gera o link que recebe leads do site e de anúncios. A chave aparece só uma vez. */
export function IntegracaoLeads({ unidades, geradaEm, unidadeAtual }: {
  unidades: { id: string; nome: string }[]; geradaEm: string | null; unidadeAtual: string | null;
}) {
  const [link, setLink] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [enviando, iniciar] = useTransition();
  const exemplo = link ? `curl -X POST "${link}" -H "Content-Type: application/json" -d '{"nome":"Maria","telefone":"11999990000","origem":"anuncio"}'` : "";

  return (
    <div className="space-y-4 text-sm">
      <p className="text-slate-600">
        Leads do site, do Facebook/Instagram (pelo Zapier ou Make) e de qualquer formulário entram sozinhos na etapa
        <strong> Entrada</strong> do funil de Leads. Telefone repetido não duplica: vira um novo registro no histórico.
      </p>
      <form className="flex flex-wrap items-end gap-3" action={(f) => {
        if (geradaEm && !confirm("Gerar uma chave nova desliga a antiga. O site e o Zapier vão precisar do link novo. Continuar?")) return;
        iniciar(async () => { setErro(null); const r = await gerarChaveLeads(f); if (r.ok && r.link) setLink(r.link); else if (!r.ok) setErro(r.erro); });
      }}>
        <label className="block min-w-48 flex-1">
          <span className="text-sm font-medium text-slate-700">Os leads entram na unidade</span>
          <select name="unidade_id" defaultValue={unidadeAtual ?? unidades[0]?.id ?? ""} className={estiloCampo}>
            {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
          </select>
        </label>
        <button disabled={enviando} className={botao.destaque}>{enviando ? "Gerando…" : geradaEm ? "Gerar link novo" : "Gerar link"}</button>
      </form>
      {geradaEm && !link && <p className="text-xs text-slate-500">Link ativo desde {new Date(geradaEm).toLocaleString("pt-BR")}. Por segurança, a chave não é mostrada de novo; se perdeu, gere outra.</p>}
      {link && (
        <div className="space-y-2 rounded-xl bg-lume-50 p-4 ring-1 ring-lume-100">
          <p className="font-medium text-lume-600">Copie agora: este link não aparece de novo.</p>
          <div className="flex gap-2">
            <input readOnly value={link} onFocus={(e) => e.target.select()} className={`${estiloCampo} mt-0 font-mono text-xs`} />
            <button type="button" onClick={async () => { await navigator.clipboard.writeText(link); setCopiado(true); }} className={botao.secundario}>{copiado ? "Copiado!" : "Copiar"}</button>
          </div>
          <p className="text-xs text-slate-600">No Zapier/Make: ação <em>Webhook → POST</em> para este link, com os campos <code>nome</code>, <code>telefone</code>, <code>email</code>, <code>origem</code> e <code>mensagem</code>.</p>
          <details className="text-xs text-slate-600"><summary className="cursor-pointer">Exemplo para o programador do site</summary><pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-white p-3 font-mono">{exemplo}</pre></details>
        </div>
      )}
      {erro && <p role="alert" className="text-rose-700">{erro}</p>}
    </div>
  );
}
