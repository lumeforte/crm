"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { LogoCompleto } from "./marca";
import { Icone } from "./icone";

type Item = { href: string; rotulo: string; icone: string };

const GRUPOS: { titulo?: string; itens: Item[] }[] = [
  { itens: [{ href: "/hoje", rotulo: "Meu dia", icone: "hoje" }] },
  {
    titulo: "Funis",
    itens: [
      { href: "/funil/leads", rotulo: "Leads", icone: "leads" },
      { href: "/funil/vendas", rotulo: "Vendas", icone: "vendas" },
      { href: "/compras", rotulo: "Compras", icone: "caixa" },
      { href: "/funil/engenharia", rotulo: "Engenharia", icone: "engenharia" },
      { href: "/funil/posvenda", rotulo: "Pós-venda", icone: "posvenda" },
    ],
  },
  {
    titulo: "Comercial",
    itens: [
      { href: "/clientes", rotulo: "Clientes", icone: "clientes" },
      { href: "/propostas", rotulo: "Propostas", icone: "propostas" },
      { href: "/contratos", rotulo: "Contratos", icone: "contratos" },
    ],
  },
  {
    titulo: "Gestão",
    itens: [
      { href: "/relatorios", rotulo: "Relatórios", icone: "relatorios" },
      { href: "/financeiro", rotulo: "Financeiro", icone: "dinheiro" },
      { href: "/equipe", rotulo: "Equipe", icone: "equipe" },
      { href: "/configuracoes", rotulo: "Configurações", icone: "config" },
    ],
  },
];

/** Menu lateral fixo no computador; no celular abre por cima com o botão ☰. */
export function MenuLateral({ rodape }: { rodape: ReactNode }) {
  const [aberto, setAberto] = useState(false);

  const conteudo = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pb-6 pt-6">
        <LogoCompleto className="h-auto w-48" />
        <button onClick={() => setAberto(false)} className="rounded-md p-1 text-forte-100 hover:bg-white/10 md:hidden" aria-label="Fechar menu">
          <Icone nome="fechar" />
        </button>
      </div>
      <nav className="sem-barra min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pb-4">
        {GRUPOS.map((g, i) => (
          <div key={i}>
            {g.titulo && <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-forte-100/45">{g.titulo}</p>}
            <ul className="space-y-1">
              {g.itens.map((it) => (
                <li key={it.href}>
                  {/* o destaque do item atual depende do endereço, que só existe no navegador */}
                  <Suspense fallback={<ItemMenu item={it} ativo={false} onClick={() => setAberto(false)} />}>
                    <ItemAtual item={it} onClick={() => setAberto(false)} />
                  </Suspense>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="mx-4 mb-4 mt-2 rounded-xl bg-white/[0.05] p-2.5">{rodape}</div>
    </div>
  );

  return (
    <>
      {/* barra do celular */}
      <div className="flex items-center gap-3 border-b border-forte-700 bg-forte-900 px-4 py-3 md:hidden print:hidden">
        <button onClick={() => setAberto(true)} className="rounded-md p-1 text-white hover:bg-white/10" aria-label="Abrir menu">
          <Icone nome="menu" />
        </button>
        <LogoCompleto className="h-7 w-auto" />
      </div>

      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 bg-gradient-to-b from-forte-900 to-forte-950 md:block print:hidden">{conteudo}</aside>

      {aberto && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setAberto(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <aside className="absolute inset-y-0 left-0 w-72 bg-gradient-to-b from-forte-900 to-forte-950 shadow-xl" onClick={(e) => e.stopPropagation()}>{conteudo}</aside>
        </div>
      )}
    </>
  );
}

function ItemAtual({ item, onClick }: { item: Item; onClick: () => void }) {
  const caminho = usePathname();
  return <ItemMenu item={item} ativo={caminho === item.href || caminho.startsWith(`${item.href}/`)} onClick={onClick} />;
}

function ItemMenu({ item, ativo, onClick }: { item: Item; ativo: boolean; onClick: () => void }) {
  return (
    <Link href={item.href} onClick={onClick}
      aria-current={ativo ? "page" : undefined}
      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
        ativo ? "bg-white/[0.09] text-white" : "text-forte-100/80 hover:bg-white/[0.06] hover:text-white"}`}>
      {ativo && <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-lume-400" aria-hidden="true" />}
      <Icone nome={item.icone} className={`h-5 w-5 ${ativo ? "text-lume-400" : "text-forte-100/60 group-hover:text-forte-100"}`} />
      {item.rotulo}
    </Link>
  );
}
