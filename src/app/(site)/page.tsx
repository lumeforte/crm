import Image from "next/image";
import Link from "next/link";
import { Cabecalho } from "./_componentes/cabecalho";
import { Efeitos } from "./_componentes/efeitos";
import { FormularioContato } from "./_componentes/formulario";
import { Galeria } from "./_componentes/galeria";
import { Simulador, SimuladorCompacto } from "./_componentes/simulador";
import { CIDADES, DIFERENCIAIS, EMPRESA, FOTOS, PASSOS, PERGUNTAS, SOLUCOES } from "./dados";

function Titulo({ texto, atraso = 0, className = "" }: { texto: string; atraso?: number; className?: string }) {
  return texto.split(" ").map((p, i) => (
    <span key={i} className="palavra">
      <span className={className} style={{ animationDelay: `${atraso + i * 70}ms` }}>{p}&nbsp;</span>
    </span>
  ));
}

function Selo({ children, escuro = false }: { children: React.ReactNode; escuro?: boolean }) {
  return (
    <div data-revelar className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] ${escuro ? "bg-white/5 text-lume-300 ring-1 ring-white/10" : "bg-lume-50 text-lume-600 ring-1 ring-lume-100"}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-lume-400 shadow-[0_0_10px] shadow-lume-400" />
      {children}
    </div>
  );
}

const Seta = ({ className = "h-5 w-5" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

const OBRAS = [
  { foto: FOTOS.casa, titulo: "Instalação residencial", texto: "Telhado cerâmico, montagem em um dia", tag: "Residencial" },
  { foto: FOTOS.comercial, titulo: "Telhado comercial", texto: "Sistema para reduzir o custo fixo do negócio", tag: "Comercial" },
  { foto: FOTOS.campo, titulo: "Sistema em solo", texto: "Ideal para propriedades rurais com área livre", tag: "Rural" },
  { foto: FOTOS.placas, titulo: "Montagem técnica", texto: "Estrutura e fixação com acabamento caprichado", tag: "Instalação" },
  { foto: FOTOS.industrial, titulo: "Usina de maior porte", texto: "Projetos para alto consumo de energia", tag: "Indústria" },
  { foto: FOTOS.entardecer, titulo: "Geração o ano todo", texto: "O sol de Goiás trabalhando por você", tag: "Resultado" },
];

export default function Site() {
  const zap = EMPRESA.whatsapp
    ? `https://wa.me/${EMPRESA.whatsapp}?text=${encodeURIComponent("Olá! Vim pelo site e quero uma simulação de energia solar.")}`
    : "#contato";

  return (
    <>
      <Cabecalho />
      <main>
        {/* ================= TOPO ================= */}
        <section id="inicio" className="relative isolate flex min-h-[100svh] items-center overflow-clip bg-forte-950 pb-20 pt-32 text-white">
          <div className="absolute inset-0 -z-20 overflow-hidden">
            <div data-paralaxe="0.18" className="absolute inset-0">
              <Image src={FOTOS.hero} alt="" fill priority sizes="100vw" className="foto-hero object-cover opacity-60" />
            </div>
          </div>
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,#02142b_8%,rgb(2_20_43/.88)_38%,rgb(6_32_63/.45)_70%,rgb(6_32_63/.2))]" />
          <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-forte-950 to-transparent" />
          <div className="grade absolute inset-0 -z-10" />
          <div className="sol pointer-events-none absolute -left-40 top-1/4 -z-10 h-[34rem] w-[34rem] rounded-full blur-2xl" />
          <div className="raios pointer-events-none absolute -left-[30rem] -top-[20rem] -z-10 h-[70rem] w-[70rem] rounded-full" />

          <div className="mx-auto grid w-full max-w-7xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-[1.25fr_1fr]">
            <div>
              <div className="aparecer mb-6 inline-flex items-center gap-2 rounded-full bg-white/5 py-1.5 pl-1.5 pr-4 text-sm text-forte-100 ring-1 ring-white/15 backdrop-blur">
                <span className="rounded-full bg-lume-400 px-2.5 py-0.5 text-xs font-bold text-forte-950">{EMPRESA.anos} anos</span>
                Energia solar em Catalão e região
              </div>
              <h1 className="font-display text-[2.6rem] font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
                <Titulo texto="Sua conta de luz" atraso={150} />
                <br className="hidden sm:block" />
                <Titulo texto="até 90% menor." atraso={450} className="bg-gradient-to-r from-lume-300 to-lume-400 bg-clip-text text-transparent" />
              </h1>
              <p className="aparecer mt-6 max-w-xl text-lg leading-relaxed text-forte-100/80" style={{ animationDelay: "800ms" }}>
                Projeto, instalação e homologação de energia solar para casas, comércios, fazendas e indústrias.
                Uma empresa da região, do primeiro contato até o sistema gerando.
              </p>
              <div className="aparecer mt-9 flex flex-wrap gap-3" style={{ animationDelay: "1000ms" }}>
                <a href="#simulador" className="botao-brilho group inline-flex items-center gap-3 rounded-full bg-lume-400 py-4 pl-7 pr-5 font-semibold text-forte-950 shadow-[0_20px_50px_-15px] shadow-lume-400/60 transition hover:bg-lume-300">
                  Simular minha economia
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-forte-950 text-lume-300 transition group-hover:translate-x-1"><Seta className="h-4 w-4" /></span>
                </a>
                <a href={zap} className="inline-flex items-center gap-2 rounded-full px-7 py-4 font-semibold text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-white/10">
                  Falar com um consultor
                </a>
              </div>
              <dl className="aparecer mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-8" style={{ animationDelay: "1200ms" }}>
                {[
                  ["Experiência", `${EMPRESA.anos} anos`],
                  ["Vida útil dos painéis", "25+ anos"],
                  ["Atendimento", "Catalão e região"],
                ].map(([k, v]) => (
                  <div key={k} className="flex flex-col">
                    <dt className="order-2 mt-1 text-xs text-forte-100/60">{k}</dt>
                    <dd className="font-display text-xl font-bold leading-tight text-white sm:text-2xl">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="aparecer flex justify-center lg:justify-end" style={{ animationDelay: "600ms" }}>
              <SimuladorCompacto />
            </div>
          </div>

          <a href="#cidades" aria-label="Rolar" className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-white/40 sm:flex">
            Role
            <span className="h-10 w-6 rounded-full ring-1 ring-white/25"><span className="mx-auto mt-2 block h-2 w-1 animate-bounce rounded-full bg-lume-300" /></span>
          </a>
        </section>

        {/* ================= CIDADES ================= */}
        <section id="cidades" className="border-b border-forte-900/5 bg-forte-950 py-6 text-white">
          <div className="faixa overflow-hidden">
            <div className="faixa-trilho flex w-max gap-10 whitespace-nowrap">
              {[...CIDADES, ...CIDADES].map((c, i) => (
                <span key={i} className="flex items-center gap-10 font-display text-lg font-semibold text-white/50">
                  {c}<span className="text-lume-400">✦</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ================= NÚMEROS ================= */}
        <section className="relative overflow-clip bg-white py-24 sm:py-32">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid items-end gap-10 lg:grid-cols-2">
              <div>
                <Selo>Por que solar em Goiás</Selo>
                <h2 data-revelar className="mt-5 font-display text-4xl font-bold leading-tight tracking-tight text-forte-950 sm:text-5xl">
                  Aqui o sol é forte.<br /><span className="text-lume-500">Sua economia também.</span>
                </h2>
              </div>
              <p data-revelar className="max-w-lg text-lg leading-relaxed text-slate-600 lg:justify-self-end">
                A região de Catalão recebe sol o ano inteiro, um dos melhores cenários do Brasil para gerar a própria energia.
                Cada real que ia para a conta passa a ficar com você.
              </p>
            </div>
            <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { n: EMPRESA.anos, s: " anos", t: "levando energia solar para a região" },
                { n: 90, s: "%", p: "até ", t: "de redução na conta de luz" },
                { n: 5.3, s: " h", c: 1, t: "de sol pleno por dia, em média, na região" },
                { n: 25, s: "+ anos", t: "de vida útil dos painéis solares" },
              ].map((x, i) => (
                <div key={i} data-revelar style={{ transitionDelay: `${i * 90}ms` }} className="group relative overflow-hidden rounded-3xl bg-areia-50 p-7 ring-1 ring-forte-900/5 transition duration-500 hover:bg-forte-950">
                  <div className="font-display text-5xl font-bold tracking-tight text-forte-950 transition group-hover:text-white">
                    {x.p && <span className="text-2xl">{x.p}</span>}
                    <span data-contar={x.n} data-casas={x.c ?? 0}>0</span>
                    <span className="text-lume-500">{x.s}</span>
                  </div>
                  <p className="mt-3 text-slate-600 transition group-hover:text-forte-100/70">{x.t}</p>
                  <div className="absolute -bottom-10 -right-10 h-28 w-28 rounded-full bg-lume-400/0 blur-2xl transition duration-700 group-hover:bg-lume-400/40" />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================= SIMULADOR ================= */}
        <section id="simulador" className="relative bg-areia-50 py-24 sm:py-32">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Selo>Simulador</Selo>
              <h2 data-revelar className="mt-5 font-display text-4xl font-bold tracking-tight text-forte-950 sm:text-5xl">Quanto você vai economizar?</h2>
              <p data-revelar className="mt-4 text-lg text-slate-600">Mova a régua com o valor da sua conta e veja na hora o sistema ideal, o investimento e o retorno.</p>
            </div>
            <div data-revelar="zoom" className="mt-14"><Simulador /></div>
          </div>
        </section>

        {/* ================= SOLUÇÕES ================= */}
        <section id="solucoes" className="bg-white py-24 sm:py-32">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <Selo>Soluções</Selo>
                <h2 data-revelar className="mt-5 max-w-xl font-display text-4xl font-bold tracking-tight text-forte-950 sm:text-5xl">Energia solar do tamanho da sua necessidade</h2>
              </div>
              <a data-revelar href="#contato" className="inline-flex items-center gap-2 font-semibold text-forte-900 hover:text-lume-600">Pedir um projeto <Seta /></a>
            </div>
            <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {SOLUCOES.map((s, i) => (
                <a key={s.id} href="#contato" data-revelar style={{ transitionDelay: `${i * 100}ms` }}
                  className="solucao group relative flex aspect-[3/4] flex-col bg-forte-900 justify-end overflow-hidden rounded-3xl p-6 text-white md:aspect-[4/5] lg:aspect-[3/4.4]">
                  <Image src={s.foto} alt={s.titulo} fill sizes="(min-width:1024px) 25vw, (min-width:768px) 50vw, 100vw" className="-z-10 object-cover transition duration-[1.4s] ease-out group-hover:scale-110" />
                  <div className="absolute inset-0 -z-10 bg-gradient-to-t from-forte-950 via-forte-950/50 to-forte-950/5 transition duration-700 group-hover:via-forte-950/70" />
                  <span className="seta absolute right-5 top-5 grid h-11 w-11 place-items-center rounded-full bg-white/15 backdrop-blur"><Seta /></span>
                  <span className="font-display text-xs font-semibold text-lume-300">0{i + 1}</span>
                  <h3 className="mt-1 font-display text-2xl font-bold">{s.titulo}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/75">{s.texto}</p>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* ================= COMO FUNCIONA ================= */}
        <section id="como-funciona" data-brilho className="brilho relative overflow-clip bg-forte-950 py-24 text-white sm:py-32">
          <div className="grade absolute inset-0" />
          <div className="relative mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-[1fr_1.2fr]">
            <div className="lg:sticky lg:top-32 lg:self-start">
              <Selo escuro>Como funciona</Selo>
              <h2 data-revelar className="mt-5 font-display text-4xl font-bold tracking-tight sm:text-5xl">Do primeiro “oi” ao sistema gerando.</h2>
              <p data-revelar className="mt-5 max-w-md text-lg text-forte-100/70">Você não precisa entender de energia solar. A gente cuida de cada etapa e mantém você informado do começo ao fim.</p>
              <div data-revelar="cortina" className="relative mt-10 hidden aspect-[4/3] overflow-hidden rounded-3xl lg:block">
                <Image src={FOTOS.instalacao} alt="Equipe instalando painéis solares" fill sizes="40vw" className="object-cover" />
              </div>
            </div>
            <ol data-trilha className="relative">
              <div className="absolute bottom-6 left-[1.6rem] top-6 w-px bg-white/10" />
              <div className="trilha-linha absolute bottom-6 left-[1.6rem] top-6 w-px" />
              {PASSOS.map((p, i) => (
                <li key={i} data-revelar className="passo relative flex gap-6 pb-12 last:pb-0">
                  <span className="bolinha relative z-10 grid h-[3.2rem] w-[3.2rem] shrink-0 place-items-center rounded-full bg-forte-900 font-display font-bold text-lume-300 ring-1 ring-white/10">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="pt-2.5">
                    <h3 className="font-display text-xl font-bold">{p.titulo}</h3>
                    <p className="mt-2 max-w-md leading-relaxed text-forte-100/65">{p.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ================= DIFERENCIAIS ================= */}
        <section className="overflow-clip bg-white py-24 sm:py-32">
          <div className="mx-auto grid max-w-7xl items-center gap-16 px-5 sm:px-8 lg:grid-cols-2">
            <div className="relative">
              <div data-revelar="cortina" className="relative aspect-[4/5] overflow-hidden rounded-3xl">
                <div data-paralaxe="0.08" className="absolute inset-0">
                  <Image src={FOTOS.equipe} alt="Técnico instalando painel solar" fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover" />
                </div>
              </div>
              <div data-revelar="direita" className="absolute -bottom-8 -right-2 w-56 rounded-3xl bg-forte-950 p-6 text-white shadow-2xl sm:-right-8">
                <div className="font-display text-5xl font-bold text-lume-300"><span data-contar={EMPRESA.anos}>0</span></div>
                <div className="mt-1 text-sm text-forte-100/70">anos de experiência em energia solar</div>
              </div>
              <div className="absolute -left-6 -top-6 -z-10 h-40 w-40 rounded-full bg-lume-100 blur-2xl" />
            </div>
            <div>
              <Selo>Por que a Lume Forte</Selo>
              <h2 data-revelar className="mt-5 font-display text-4xl font-bold tracking-tight text-forte-950 sm:text-5xl">Energia que ilumina, força que transforma.</h2>
              <div className="mt-10 grid gap-4 sm:grid-cols-2">
                {DIFERENCIAIS.map((d, i) => (
                  <div key={i} data-revelar style={{ transitionDelay: `${i * 90}ms` }} className="rounded-3xl bg-areia-50 p-6 ring-1 ring-forte-900/5 transition duration-500 hover:-translate-y-1 hover:bg-white hover:shadow-[0_30px_60px_-30px_rgb(6_32_63/0.35)]">
                    <div className="mb-4 grid h-11 w-11 place-items-center rounded-2xl bg-forte-950 text-lume-300">
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" strokeLinejoin="round" /></svg>
                    </div>
                    <h3 className="font-display text-lg font-bold text-forte-950">{d.titulo}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{d.texto}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ================= OBRAS ================= */}
        <section id="obras" className="bg-areia-50 py-24 sm:py-32">
          <div className="mx-auto mb-12 flex max-w-7xl flex-wrap items-end justify-between gap-6 px-5 sm:px-8">
            <div>
              <Selo>Obras</Selo>
              <h2 data-revelar className="mt-5 font-display text-4xl font-bold tracking-tight text-forte-950 sm:text-5xl">Energia solar em todo tipo de telhado.</h2>
            </div>
            <p data-revelar className="max-w-sm text-slate-600">Arraste para o lado e veja alguns tipos de instalação que fazemos.</p>
          </div>
          <Galeria obras={OBRAS} />
        </section>

        {/* ================= DÚVIDAS ================= */}
        <section id="duvidas" className="bg-white py-24 sm:py-32">
          <div className="mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-[1fr_1.5fr]">
            <div>
              <Selo>Dúvidas</Selo>
              <h2 data-revelar className="mt-5 font-display text-4xl font-bold tracking-tight text-forte-950 sm:text-5xl">Perguntas frequentes</h2>
              <p data-revelar className="mt-4 text-slate-600">Não achou sua resposta? <a href="#contato" className="font-semibold text-lume-600 underline-offset-4 hover:underline">Fale com a gente.</a></p>
            </div>
            <div className="divide-y divide-forte-900/10 border-y border-forte-900/10">
              {PERGUNTAS.map((q, i) => (
                <details key={i} data-revelar style={{ transitionDelay: `${i * 50}ms` }} className="pergunta group" name="faq">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 font-display text-lg font-semibold text-forte-950 transition hover:text-lume-600">
                    {q.p}
                    <span className="mais grid h-9 w-9 shrink-0 place-items-center rounded-full bg-areia-100 text-xl leading-none text-forte-900">+</span>
                  </summary>
                  <p className="max-w-2xl pb-6 leading-relaxed text-slate-600">{q.r}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ================= CONTATO ================= */}
        <section id="contato" data-brilho className="brilho relative isolate overflow-clip bg-forte-950 py-24 text-white sm:py-32">
          <div className="absolute inset-0 -z-10">
            <Image src={FOTOS.entardecer} alt="" fill sizes="100vw" className="object-cover opacity-20" />
            <div className="absolute inset-0 bg-gradient-to-br from-forte-950 via-forte-950/95 to-forte-900/80" />
          </div>
          <div className="sol pointer-events-none absolute -right-40 top-10 -z-10 h-[30rem] w-[30rem] rounded-full blur-2xl" />
          <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-2">
            <div>
              <Selo escuro>Proposta grátis</Selo>
              <h2 data-revelar className="mt-5 font-display text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
                Comece a economizar <span className="text-lume-300">este mês.</span>
              </h2>
              <p data-revelar className="mt-5 max-w-md text-lg text-forte-100/70">
                Deixe seus dados e um consultor da região chama você no WhatsApp com a simulação completa e as melhores opções de pagamento.
              </p>
              <ul className="mt-8 space-y-3">
                {["Resposta rápida pelo WhatsApp", "Visita técnica sem compromisso", `Atendimento em ${CIDADES.slice(0, 3).join(", ")} e região`].map((t, i) => (
                  <li key={t} data-revelar="esquerda" style={{ transitionDelay: `${i * 100}ms` }} className="flex items-center gap-3 text-forte-100/85">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-lume-400/15 text-lume-300">
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3"><path d="m5 12 5 5 9-10" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div data-revelar="zoom" className="relative"><FormularioContato /></div>
          </div>
        </section>
      </main>

      {/* ================= RODAPÉ ================= */}
      <footer className="bg-forte-950 pb-28 pt-16 text-forte-100/60 sm:pb-12">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid gap-10 border-b border-white/10 pb-12 md:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <Image src="/marca/logo.webp" alt="Lume Forte — Solar e soluções energéticas" width={1143} height={225} className="h-10 w-auto" />
              <p className="mt-5 max-w-sm text-sm leading-relaxed">
                Energia solar para casas, comércios, propriedades rurais e indústrias. {EMPRESA.anos} anos de experiência em {EMPRESA.cidade}/{EMPRESA.uf} e região.
              </p>
            </div>
            <div>
              <div className="text-sm font-semibold text-white">Navegue</div>
              <ul className="mt-4 space-y-2 text-sm">
                {[["#simulador", "Simulador"], ["#solucoes", "Soluções"], ["#como-funciona", "Como funciona"], ["#duvidas", "Dúvidas"], ["#contato", "Contato"]].map(([h, r]) => (
                  <li key={h}><a href={h} className="transition hover:text-lume-300">{r}</a></li>
                ))}
              </ul>
            </div>
            <div>
              <div className="text-sm font-semibold text-white">Atendimento</div>
              <p className="mt-4 text-sm leading-relaxed">{CIDADES.slice(0, 8).join(" · ")} e cidades vizinhas.</p>
              {EMPRESA.endereco && <p className="mt-3 text-sm">{EMPRESA.endereco}</p>}
              {EMPRESA.instagram && <a href={`https://instagram.com/${EMPRESA.instagram}`} className="mt-3 block text-sm hover:text-lume-300">@{EMPRESA.instagram}</a>}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 pt-8 text-xs">
            <span>© {EMPRESA.nome} — {EMPRESA.slogan}{EMPRESA.cnpj && ` · CNPJ ${EMPRESA.cnpj}`}</span>
            <Link href="/login" className="hover:text-white">Área da equipe</Link>
          </div>
        </div>
      </footer>

      {/* botão flutuante e barra do celular */}
      <a href={zap} aria-label="Falar no WhatsApp"
        className="flutuante fixed bottom-6 right-6 z-40 hidden h-16 w-16 place-items-center rounded-full bg-[#25d366] text-white shadow-[0_15px_40px_-10px_rgb(37_211_102/.7)] transition hover:scale-110 sm:grid">
        <svg viewBox="0 0 32 32" className="h-8 w-8" fill="currentColor" aria-hidden><path d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3Zm0 23.7c-2 0-4-.6-5.7-1.6l-.4-.3-3.9 1 1-3.8-.3-.4A10.7 10.7 0 1 1 16 26.7Zm5.9-8c-.3-.2-1.9-1-2.2-1s-.5-.2-.7.2l-1 1.2c-.2.2-.4.3-.7.1a8.8 8.8 0 0 1-4.4-3.8c-.3-.6.3-.5 1-1.7.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.6 3.6 0 0 0-1.1 2.7c0 1.6 1.2 3.1 1.3 3.3.2.2 2.3 3.5 5.5 4.9 2 .9 2.8.9 3.8.8.6-.1 1.9-.8 2.2-1.5.3-.8.3-1.4.2-1.5l-.7-.6Z" /></svg>
      </a>
      <div className="barra-movel fixed inset-x-3 bottom-3 z-40 flex gap-2 rounded-2xl bg-forte-950/90 p-2 shadow-2xl ring-1 ring-white/10 backdrop-blur-xl sm:hidden">
        <a href="#simulador" className="flex-1 rounded-xl bg-lume-400 py-3 text-center text-sm font-semibold text-forte-950">Simular economia</a>
        <a href={zap} className="grid w-14 place-items-center rounded-xl bg-[#25d366] text-white" aria-label="WhatsApp">
          <svg viewBox="0 0 32 32" className="h-6 w-6" fill="currentColor" aria-hidden><path d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3Zm5.9 15.7c-.3-.2-1.9-1-2.2-1s-.5-.2-.7.2l-1 1.2c-.2.2-.4.3-.7.1a8.8 8.8 0 0 1-4.4-3.8c-.3-.6.3-.5 1-1.7.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.6 3.6 0 0 0-1.1 2.7c0 1.6 1.2 3.1 1.3 3.3.2.2 2.3 3.5 5.5 4.9 2 .9 2.8.9 3.8.8.6-.1 1.9-.8 2.2-1.5.3-.8.3-1.4.2-1.5l-.7-.6Z" /></svg>
        </a>
      </div>

      <Efeitos />
    </>
  );
}
