import type { Metadata } from "next";
import { Sora } from "next/font/google";
import "./site.css";
import { CIDADES, EMPRESA } from "./dados";

const sora = Sora({ variable: "--font-sora", subsets: ["latin"], weight: ["400", "600", "700", "800"] });

const titulo = "Lume Forte | Energia solar em Catalão e região";
const descricao =
  "Energia solar para casas, comércios, propriedades rurais e indústrias em Catalão, Ipameri, Caldas Novas e região. " +
  `${EMPRESA.anos} anos de experiência. Simule sua economia agora.`;

export const metadata: Metadata = {
  title: titulo,
  description: descricao,
  robots: { index: true, follow: true },
  openGraph: { title: titulo, description: descricao, type: "website", locale: "pt_BR", siteName: "Lume Forte" },
};

const dadosEstruturados = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: "Lume Forte — Solar e soluções energéticas",
  description: descricao,
  address: { "@type": "PostalAddress", addressLocality: EMPRESA.cidade, addressRegion: EMPRESA.uf, addressCountry: "BR" },
  areaServed: CIDADES.map((c) => ({ "@type": "City", name: c })),
};

export default function LayoutSite({ children }: LayoutProps<"/">) {
  return (
    <div className={`${sora.variable} site`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados) }} />
      {children}
    </div>
  );
}
