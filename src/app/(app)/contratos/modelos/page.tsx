import { Suspense } from "react";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { Cabecalho, Conteudo, Cartao, Carregando, Selo, Vazio, TabelaSimples, botao, SemPermissao } from "@/components/ui";
import { FormAcao, BotaoEnviar } from "@/components/form-acao";
import { TextoContrato } from "@/components/texto-contrato";
import { data } from "@/lib/formato";
import { novaVersaoModelo, ativarVersao } from "../actions";

export default function PaginaModelos() {
  return (
    <>
      <Cabecalho voltar="/contratos" titulo="Modelos de contrato"
        subtitulo="Cada alteração vira uma nova versão. Contratos já gerados continuam com a versão que usaram." />
      <Suspense fallback={<Carregando />}><Modelos /></Suspense>
    </>
  );
}

async function Modelos() {
  const eu = await usuarioAtual();
  const pode = eu.permissoes.includes("contratos.modelos");
  const supabase = await supabaseServer();
  const { data: modelos } = await supabase.from("contrato_modelos").select("id, nome, versao, corpo, ativo, criado_em").order("versao", { ascending: false });
  const ativo = modelos?.find((m) => m.ativo) ?? modelos?.[0];

  return (
    <Conteudo largo>
      <Cartao titulo="Versões">
        {modelos?.length ? (
          <TabelaSimples
            cabecalho={["Modelo", "Versão", "Criada em", "Situação", ""]}
            linhas={modelos.map((m) => [
              m.nome, `v${m.versao}`, data(m.criado_em),
              m.ativo ? <Selo key="s" cor="bg-forte-50 text-forte-700">Em uso</Selo> : <Selo key="s" cor="bg-slate-100 text-slate-500">Arquivada</Selo>,
              pode && !m.ativo ? (
                <form key="f" action={async () => { "use server"; await ativarVersao(m.id, m.nome); }}>
                  <button className={botao.link}>Voltar a usar</button>
                </form>
              ) : "",
            ])}
          />
        ) : <Vazio>Nenhum modelo cadastrado.</Vazio>}
      </Cartao>

      {ativo && (
        <div className="grid gap-6 xl:grid-cols-2">
          {pode ? (
            <Cartao titulo={`Editar (cria a v${(modelos?.[0]?.versao ?? 0) + 1})`}>
              <FormAcao acao={novaVersaoModelo.bind(null, ativo.nome)} className="space-y-3">
                <textarea name="corpo" defaultValue={ativo.corpo} rows={30}
                  className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs leading-relaxed outline-none focus:border-forte-600" />
                <p className="text-xs text-slate-500">
                  Campos automáticos entre chaves duplas, por exemplo {"{{cliente.nome}}"}, {"{{valor.total}}"}, {"{{sistema.potencia_kwp}}"}.
                  Use # para o título, ## para seções e **texto** para negrito. Revise com o advogado antes de ativar.
                </p>
                <div className="flex justify-end"><BotaoEnviar className={botao.primario}>Salvar nova versão</BotaoEnviar></div>
              </FormAcao>
            </Cartao>
          ) : <SemPermissao />}
          <Cartao titulo={`Pré-visualização — v${ativo.versao}`}>
            <TextoContrato texto={ativo.corpo} />
          </Cartao>
        </div>
      )}
    </Conteudo>
  );
}
