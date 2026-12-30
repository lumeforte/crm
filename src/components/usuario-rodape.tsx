import { usuarioAtual } from "@/lib/auth";
import { sair } from "@/app/login/actions";
import { PAPEIS } from "@/lib/formato";
import { Icone } from "./icone";

export async function UsuarioRodape() {
  const u = await usuarioAtual();
  const iniciais = u.nome.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="flex items-center gap-3 px-2">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-lume-300 to-lume-500 text-xs font-bold text-forte-900">{iniciais}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{u.nome}</p>
        <p className="truncate text-xs text-forte-100/70">{PAPEIS[u.papel] ?? u.papel}</p>
      </div>
      <form action={sair}>
        <button className="rounded-md p-1.5 text-forte-100 hover:bg-white/10 hover:text-white" title="Sair" aria-label="Sair">
          <Icone nome="sair" />
        </button>
      </form>
    </div>
  );
}
