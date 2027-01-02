"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { Icone } from "@/components/icone";
import { registrarAnexo, excluirAnexo } from "./anexos-actions";

export const CATEGORIAS_ANEXO: [string, string][] = [
  ["conta_luz", "Conta de luz"], ["documento", "Documento (RG, CNH, CNPJ)"], ["telhado", "Fotos do telhado / local"],
  ["projeto", "Projeto / ART"], ["homologacao", "Homologação"], ["instalacao", "Fotos da instalação"], ["nota_fiscal", "Nota fiscal"], ["outro", "Outro"],
];

const LIMITE = 20 * 1024 * 1024;

export type ArquivoCard = { id: string; nome: string; categoria: string; tamanho: number | null; tipo_mime: string | null; criado_em: string; autor: string | null; url: string | null; meu: boolean };

const tamanho = (b: number | null) => (b === null ? "" : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB`);

/** Envio e lista dos arquivos do cliente. O arquivo vai direto do navegador para o cofre (Storage). */
export function Anexos({ cardId, arquivos, podeEnviar, podeExcluirTodos, supabaseUrl, supabaseChave, categorias = CATEGORIAS_ANEXO }: {
  cardId: string; arquivos: ArquivoCard[]; podeEnviar: boolean; podeExcluirTodos: boolean; supabaseUrl: string; supabaseChave: string;
  /** Só estes tipos (ex.: a nota fiscal na ficha da compra) */
  categorias?: [string, string][];
}) {
  const router = useRouter();
  const entrada = useRef<HTMLInputElement>(null);
  const [categoria, setCategoria] = useState(categorias[0]?.[0] ?? "outro");
  const [enviando, setEnviando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const [excluindo, iniciar] = useTransition();

  async function enviar(lista: FileList | File[]) {
    setErro(null);
    const supabase = supabaseNavegador(supabaseUrl, supabaseChave);
    for (const arq of Array.from(lista)) {
      if (arq.size > LIMITE) { setErro(`${arq.name}: maior que 20 MB.`); continue; }
      setEnviando(arq.name);
      const limpo = arq.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.-]+/g, "_").slice(-80);
      const caminho = `${cardId}/${crypto.randomUUID()}-${limpo}`;
      const { error } = await supabase.storage.from("anexos").upload(caminho, arq, { contentType: arq.type || undefined });
      if (error) {
        setErro(/mime|type/i.test(error.message) ? `${arq.name}: envie foto (JPG, PNG, HEIC) ou PDF.` : `${arq.name}: não foi possível enviar (${error.message}).`);
        continue;
      }
      const r = await registrarAnexo(cardId, { nome: arq.name, caminho, tamanho: arq.size, tipo: arq.type, categoria });
      if (!r.ok) setErro(r.erro);
    }
    setEnviando(null);
    if (entrada.current) entrada.current.value = "";
    router.refresh();
  }

  const grupos = categorias.map(([c, r]) => [r, arquivos.filter((a) => a.categoria === c)] as const).filter(([, l]) => l.length);

  return (
    <div className="space-y-6">
      {podeEnviar && (
        <div
          onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => { e.preventDefault(); setArrastando(false); if (e.dataTransfer.files.length) enviar(e.dataTransfer.files); }}
          className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${arrastando ? "border-lume-400 bg-lume-50" : "border-areia-200 bg-white"}`}>
          <div className="mx-auto flex max-w-md flex-col items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-forte-50 text-forte-600"><Icone nome="caixa" /></span>
            <p className="text-sm text-slate-600">Arraste fotos ou PDFs aqui, ou escolha no computador/celular. Até 20 MB cada.</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {categorias.length > 1 && (
                <select value={categoria} onChange={(e) => setCategoria(e.target.value)} aria-label="Tipo do arquivo"
                  className="rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-8 text-sm shadow-sm">
                  {categorias.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                </select>
              )}
              <button type="button" disabled={!!enviando} onClick={() => entrada.current?.click()}
                className="rounded-xl bg-forte-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-forte-600 disabled:opacity-50">
                {enviando ? `Enviando ${enviando}…` : "Escolher arquivos"}
              </button>
            </div>
            <input ref={entrada} type="file" multiple hidden accept="image/*,application/pdf" onChange={(e) => e.target.files && enviar(e.target.files)} />
          </div>
        </div>
      )}
      {erro && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-100">{erro}</p>}

      {grupos.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-8 text-center text-sm text-slate-500 ring-1 ring-black/5">Nenhum arquivo ainda. Comece pela conta de luz e um documento do cliente.</p>
      ) : grupos.map(([rotulo, lista]) => (
        <section key={rotulo}>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{rotulo}</h3>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {lista.map((a) => {
              const imagem = a.tipo_mime?.startsWith("image/") && !/hei[cf]/.test(a.tipo_mime);
              return (
                <li key={a.id} className="cartao flex items-center gap-3 p-3">
                  <a href={a.url ?? "#"} target="_blank" rel="noopener noreferrer"
                    className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-areia-100 text-xs font-bold text-forte-700">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {imagem && a.url ? <img src={a.url} alt="" className="h-full w-full object-cover" /> : "PDF"}
                  </a>
                  <div className="min-w-0 flex-1">
                    <a href={a.url ?? "#"} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-medium text-forte-900 hover:underline">{a.nome}</a>
                    <p className="truncate text-xs text-slate-500">{tamanho(a.tamanho)} · {new Date(a.criado_em).toLocaleDateString("pt-BR")}{a.autor ? ` · ${a.autor}` : ""}</p>
                  </div>
                  {(a.meu || podeExcluirTodos) && podeEnviar && (
                    <button type="button" disabled={excluindo} title="Excluir arquivo"
                      onClick={() => { if (confirm(`Excluir ${a.nome}?`)) iniciar(async () => { const r = await excluirAnexo(cardId, a.id); if (!r.ok) setErro(r.erro); router.refresh(); }); }}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-700">
                      <Icone nome="lixo" className="h-4 w-4" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p className="text-xs text-slate-400">Os arquivos ficam num cofre privado: só quem pode ver este cliente consegue abrir.</p>
    </div>
  );
}
