/** URL e chave pública do Supabase. Aceita os nomes com ou sem o prefixo NEXT_PUBLIC_. */
export function configSupabase() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const faltando = [!url && "SUPABASE_URL", !chave && "SUPABASE_PUBLISHABLE_KEY"].filter(Boolean) as string[];
  return { url: url ?? "", chave: chave ?? "", faltando };
}
