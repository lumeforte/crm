import { Suspense } from "react";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { Cabecalho, Conteudo, Cartao, Carregando, Selo, botao, estiloCampo, SemPermissao } from "@/components/ui";
import { FormAcao, BotaoEnviar } from "@/components/form-acao";
import { PAPEIS } from "@/lib/formato";
import { salvarMembro } from "../configuracoes/actions";

export default function PaginaEquipe() {
  return (
    <>
      <Cabecalho titulo="Equipe" subtitulo="Quem acessa o CRM, com qual papel e em qual unidade." />
      <Suspense fallback={<Carregando />}><Equipe /></Suspense>
    </>
  );
}

async function Equipe() {
  const eu = await usuarioAtual();
  if (!eu.permissoes.includes("usuarios.gerenciar")) return <Conteudo><SemPermissao /></Conteudo>;
  const supabase = await supabaseServer();
  const [{ data: membros }, { data: unidades }] = await Promise.all([
    supabase.from("perfis").select("id, nome, email, papel, unidade_id, ativo").order("ativo", { ascending: false }).order("nome"),
    supabase.from("unidades").select("id, nome").order("nome"),
  ]);

  return (
    <Conteudo largo>
      <Cartao titulo="Como adicionar alguém">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
          <li>No Supabase, vá em <strong>Authentication → Users → Add user → Send invitation</strong> e coloque o e-mail da pessoa.</li>
          <li>Ela recebe o convite, cria a senha e aparece aqui como <em>Somente leitura</em>.</li>
          <li>Escolha o papel e a unidade dela abaixo e clique em Salvar.</li>
        </ol>
        <p className="mt-3 text-xs text-slate-500">Para tirar o acesso de alguém que saiu, desmarque “Ativo”. O histórico dela continua guardado.</p>
      </Cartao>

      <div className="space-y-3">
        {(membros ?? []).map((m) => (
          <FormAcao key={m.id} acao={salvarMembro.bind(null, m.id)}
            className={`grid items-end gap-3 rounded-xl border bg-white p-4 shadow-sm md:grid-cols-[1.5fr_1.2fr_1fr_auto_auto] ${m.ativo ? "border-slate-200" : "border-slate-200 opacity-60"}`}>
            <label className="block">
              <span className="text-xs text-slate-500">{m.email} {m.id === eu.id && <Selo cor="bg-lume-50 text-lume-600">você</Selo>}</span>
              <input name="nome" defaultValue={m.nome} className={estiloCampo} />
            </label>
            <label className="block">
              <span className="text-xs text-slate-500">Papel</span>
              <select name="papel" defaultValue={m.papel} disabled={m.id === eu.id} className={estiloCampo}>
                {Object.entries(PAPEIS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
              </select>
              {m.id === eu.id && <input type="hidden" name="papel" value={m.papel} />}
            </label>
            <label className="block">
              <span className="text-xs text-slate-500">Unidade</span>
              <select name="unidade_id" defaultValue={m.unidade_id ?? ""} className={estiloCampo}>
                <option value="">—</option>
                {(unidades ?? []).map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
              <input type="checkbox" name="ativo" defaultChecked={m.ativo} disabled={m.id === eu.id} /> Ativo
              {m.id === eu.id && <input type="hidden" name="ativo" value="on" />}
            </label>
            <BotaoEnviar className={botao.secundario}>Salvar</BotaoEnviar>
          </FormAcao>
        ))}
      </div>
    </Conteudo>
  );
}
