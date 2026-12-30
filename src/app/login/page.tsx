import Link from "next/link";
import { TelaAcesso } from "@/components/tela-acesso";
import { FormLogin } from "./form";
import { LinkDoEmail } from "./link-do-email";

export default function Login() {
  return (
    <TelaAcesso titulo="Entrar" subtitulo="Use o e-mail cadastrado pelo administrador.">
      <LinkDoEmail />
      <FormLogin />
      <p className="mt-6 text-center text-sm">
        <Link href="/esqueci-senha" className="font-medium text-forte-600 hover:underline">Esqueci minha senha</Link>
      </p>
    </TelaAcesso>
  );
}
