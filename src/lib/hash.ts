import { createHash } from "node:crypto";

/** Código SHA-256 do texto: muda se qualquer letra do contrato mudar. */
export const sha256 = (texto: string) => createHash("sha256").update(texto, "utf8").digest("hex");
