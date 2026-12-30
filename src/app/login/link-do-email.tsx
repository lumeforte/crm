"use client";

import { useEffect } from "react";

/**
 * Links de convite e de recuperação do Supabase podem chegar aqui com o acesso no "#" do endereço
 * (o navegador mantém o "#" quando é redirecionado para o login). Passa para a tela que confirma.
 */
export function LinkDoEmail() {
  useEffect(() => {
    const h = window.location.hash;
    if (h.includes("access_token") || h.includes("error_description")) window.location.replace(`/auth/confirmar${h}`);
  }, []);
  return null;
}
