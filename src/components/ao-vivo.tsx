"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/navegador";

const PADRAO = ["card_posicoes", "cards"];

/**
 * Quadro ao vivo: quando alguém da equipe move, cria ou edita um card, a tela de todo mundo atualiza.
 * O Supabase só avisa sobre cards que a pessoa pode ver (RLS). Espera o arraste terminar para não atrapalhar.
 */
export function AoVivo({ url, chave, pausado, tabelas = PADRAO }: { url: string; chave: string; pausado: boolean; tabelas?: string[] }) {
  const router = useRouter();
  const pausa = useRef(pausado);
  const pendente = useRef(false);

  useEffect(() => {
    pausa.current = pausado;
    if (!pausado && pendente.current) { pendente.current = false; router.refresh(); }
  }, [pausado, router]);

  useEffect(() => {
    if (!url || !chave) return;
    const supabase = supabaseNavegador(url, chave);
    let espera: ReturnType<typeof setTimeout> | null = null;
    const avisar = () => {
      if (espera) clearTimeout(espera);
      espera = setTimeout(() => {
        if (document.hidden || pausa.current) { pendente.current = true; return; }
        router.refresh();
      }, 800);
    };
    const canal = supabase.channel(`quadro-${Math.random().toString(36).slice(2)}`);
    for (const table of tabelas) canal.on("postgres_changes", { event: "*", schema: "public", table }, avisar);
    canal.subscribe();
    const voltou = () => { if (!document.hidden && pendente.current) { pendente.current = false; router.refresh(); } };
    document.addEventListener("visibilitychange", voltou);
    return () => {
      if (espera) clearTimeout(espera);
      document.removeEventListener("visibilitychange", voltou);
      supabase.removeChannel(canal);
    };
  }, [url, chave, router, tabelas]);

  return null;
}
