import Link from "next/link";

const ABAS: [string, string][] = [
  ["/compras", "Quadro de compras"],
  ["/compras/logistica", "Logística"],
  ["/compras/materiais", "Materiais"],
  ["/compras/cadastros", "Kits e fornecedores"],
];

export function AbasCompras({ ativa }: { ativa: string }) {
  return (
    <nav className="mx-6 mb-4 mt-2 flex w-fit shrink-0 max-w-full gap-1 overflow-x-auto rounded-xl bg-areia-100 p-1 md:mx-10">
      {ABAS.map(([href, rotulo]) => (
        <Link key={href} href={href}
          className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition ${
            ativa === href ? "bg-white text-forte-900 shadow-sm" : "text-slate-500 hover:text-forte-700"}`}>
          {rotulo}
        </Link>
      ))}
    </nav>
  );
}
