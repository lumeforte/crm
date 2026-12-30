import { createServerClient } from "@supabase/ssr";
import { configSupabase } from "./config";
import { cookies } from "next/headers";

/** Cliente Supabase para Server Components, Server Actions e Route Handlers (age como o usuário logado; RLS se aplica). */
export async function supabaseServer() {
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
