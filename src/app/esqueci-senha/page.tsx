import Link from "next/link";
import { TelaAcesso } from "@/components/tela-acesso";
import { FormAcao, BotaoEnviar } from "@/components/form-acao";
import { Campo, botao } from "@/components/ui";
import { pedirNovaSenha } from "../auth/actions";

export default function PaginaEsqueciSenha() {
  return (
    <TelaAcesso titulo="Esqueci minha senha" subtitulo="Enviamos um link para você criar uma nova senha.">
      <FormAcao acao={pedirNovaSenha} className="space-y-4">
        <Campo rotulo="E-mail" nome="email" tipo="email" obrigatorio />
        <BotaoEnviar className={`${botao.primario} w-full py-2.5`} pendente="Enviando…">Enviar link</BotaoEnviar>
      </FormAcao>
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-medium text-forte-600 hover:underline">Voltar para o login</Link>
      </p>
    </TelaAcesso>
  );
}
