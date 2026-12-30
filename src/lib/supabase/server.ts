import { createServerClient } from "@supabase/ssr";
import { configSupabase } from "./config";
import { cookies } from "next/headers";
import { io } from "next/cache";

/** Cliente Supabase para Server Components, Server Actions e Route Handlers (age como o usuário logado; RLS se aplica). */
export async function supabaseServer() {
  // a sessão é sempre da requisição atual (o Supabase consulta o relógio para validar o login)
  await io();
  const store = await cookies();
  return createServerClient(
    configSupabase().url,
    configSupabase().chave,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (lista) => {
          try {
            lista.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            // Server Component não pode gravar cookie; o proxy renova a sessão.
          }
        },
      },
    },
  );
}
