import { io } from "next/cache";

/** Hora atual da requisição (para "dias sem contato", "atrasada" etc.). Só no servidor. */
export async function agoraDaRequisicao() {
  await io();
  return Date.now();
}
