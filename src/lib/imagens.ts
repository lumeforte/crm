/** Carregador de imagens: fotos do Unsplash já vêm no tamanho certo pelo próprio Unsplash (sem gastar a cota de otimização da Vercel). */
export default function carregarImagem({ src, width, quality }: { src: string; width: number; quality?: number }) {
  if (src.startsWith("https://images.unsplash.com/")) return `${src}&w=${width}&q=${quality ?? 72}`;
  return `${src}${src.includes("?") ? "&" : "?"}w=${width}`;
}
