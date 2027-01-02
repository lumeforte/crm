import Image from "next/image";

/** Ícone "LF" + nome no estilo do logo. `claro` = sobre fundo escuro (menu, login). */
export function Marca({ claro = false, slogan = true }: { claro?: boolean; slogan?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Image src="/marca/icone.png" alt="" width={36} height={36} priority className="h-9 w-9 rounded-[10px]" />
      <span className="whitespace-nowrap leading-none">
        <span className="block text-base font-extrabold uppercase italic tracking-tight">
          <span className={claro ? "text-white" : "text-forte-900"}>Lume</span>{" "}
          <span className={claro ? "text-lume-400" : "text-lume-500"}>Forte</span>
        </span>
        {slogan && (
          <span className={`mt-1 block text-[8px] font-medium uppercase tracking-[0.2em] ${claro ? "text-forte-100/70" : "text-slate-500"}`}>
            Solar e soluções energéticas
          </span>
        )}
      </span>
    </span>
  );
}

/** Logo horizontal completo (imagem oficial, fundo transparente). Só sobre fundo escuro. */
export function LogoCompleto({ className = "" }: { className?: string }) {
  return (
    <Image src="/marca/logo.webp" alt="Lume Forte — Solar e soluções energéticas" width={1143} height={225} priority className={className} />
  );
}
