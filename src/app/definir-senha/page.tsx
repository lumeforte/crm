import { Suspense } from "react";
import { TelaAcesso } from "@/components/tela-acesso";
import { FormAcao, BotaoEnviar } from "@/components/form-acao";
import { Campo, botao } from "@/components/ui";
import { CampoSenha } from "@/components/campo-senha";
import { usuarioAtual } from "@/lib/auth";
import { definirSenha } from "../auth/actions";

export default function PaginaDefinirSenha() {
  return (
    <TelaAcesso titulo="Crie sua senha" subtitulo="Com ela você entra no CRM daqui pra frente.">
      <Suspense fallback={<p className="text-sm text-slate-500">Carregando…</p>}><Formulario /></Suspense>
    </TelaAcesso>
  );
}

async function Formulario() {
  const eu = await usuarioAtual();
  const nomeProvisorio = !eu.nome || /^[^\s]+$/.test(eu.nome) && !eu.nome.includes(" ");
  return (
    <FormAcao acao={definirSenha} className="space-y-4">
      <Campo rotulo="Seu nome" nome="nome" valor={nomeProvisorio ? "" : eu.nome} obrigatorio ajuda="Como os colegas vão ver você no CRM." />
      <CampoSenha rotulo="Nova senha" nome="senha" autoComplete="new-password" ajuda="Pelo menos 8 caracteres, com letras e números." />
      <CampoSenha rotulo="Repita a senha" nome="confirmacao" autoComplete="new-password" />
      <BotaoEnviar className={`${botao.primario} w-full py-2.5`}>Salvar e entrar</BotaoEnviar>
    </FormAcao>
  );
}
