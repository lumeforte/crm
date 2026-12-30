export type Resultado = { ok: true; mensagem?: string; id?: string } | { ok: false; erro: string };

/** Traduz os erros mais comuns do banco para algo que o usuário entenda. */
export function erroAmigavel(mensagem: string): string {
  if (/row-level security|permission denied/i.test(mensagem)) return "Você não tem permissão para fazer isso.";
  if (/duplicate key/i.test(mensagem)) return "Já existe um registro igual.";
  return mensagem;
}
