import { TelaAcesso } from "@/components/tela-acesso";
import { FormLogin } from "./form";
import { LinkDoEmail } from "./link-do-email";

export default function Login() {
  return (
    <TelaAcesso titulo="Entrar" subtitulo="Use o e-mail cadastrado pelo administrador.">
      <LinkDoEmail />
      <FormLogin />
    </TelaAcesso>
  );
}
