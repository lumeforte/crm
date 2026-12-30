import { Suspense } from "react";
import { MenuLateral } from "@/components/menu-lateral";
import { UsuarioRodape } from "@/components/usuario-rodape";

export default function LayoutApp({ children }: LayoutProps<"/">) {
  return (
    <div className="flex h-dvh flex-col md:flex-row print:block print:h-auto">
      <MenuLateral rodape={<Suspense fallback={<div className="h-12" />}><UsuarioRodape /></Suspense>} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto print:overflow-visible">{children}</div>
    </div>
  );
}
