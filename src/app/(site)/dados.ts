/**
 * Textos e contatos do site. Troque aqui quando tiver os dados definitivos.
 * WHATSAPP: só números, com 55 + DDD (ex.: "5564999999999"). Vazio = o botão leva ao formulário.
 */
export const EMPRESA = {
  nome: "Lume Forte",
  slogan: "Solar e soluções energéticas",
  cidade: "Catalão",
  uf: "GO",
  whatsapp: "",
  instagram: "", // ex.: "lumeforte"
  cnpj: "", // ex.: "00.000.000/0001-00"
  endereco: "", // ex.: "Rua ..., Centro, Catalão - GO"
  anos: 10,
};

export const CIDADES = [
  "Catalão", "Ipameri", "Caldas Novas", "Goiandira", "Cumari", "Três Ranchos", "Ouvidor",
  "Davinópolis", "Anhanguera", "Campo Alegre de Goiás", "Nova Aurora", "Pires do Rio",
  "Urutaí", "Rio Quente", "Corumbaíba", "Marzagão",
];

/** Fotos ilustrativas (Unsplash, uso livre). Troque pelas fotos das obras da Lume Forte. */
const u = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&q=75`;
export const FOTOS = {
  hero: u("photo-1613665813446-82a78c468a1d"),
  residencial: u("photo-1655300256335-beef51a914fe"),
  comercial: u("photo-1509389928833-fe62aef36deb"),
  rural: u("photo-1497435334941-8c899ee9e8e9"),
  industrial: u("photo-1509391366360-2e959784a276"),
  instalacao: u("photo-1660330589257-813305a4a383"),
  equipe: u("photo-1624397640148-949b1732bb0a"),
  tecnico: u("photo-1726221062299-88f27b653c59"),
  capacete: u("photo-1648135327756-b606e2eb8caa"),
  placas: u("photo-1668097613572-40b7c11c8727"),
  campo: u("photo-1558449028-b53a39d100fc"),
  entardecer: u("photo-1611365892117-00ac5ef43c90"),
  casa: u("photo-1719559519300-e9d2c2bf6de1"),
};

export const SOLUCOES = [
  { id: "residencial", titulo: "Residencial", texto: "Para casas e condomínios. A conta cai já no primeiro mês de geração e o imóvel se valoriza.", foto: FOTOS.residencial },
  { id: "comercial", titulo: "Comercial", texto: "Lojas, clínicas, escritórios e postos: menos custo fixo todo mês e mais margem no caixa.", foto: FOTOS.comercial },
  { id: "rural", titulo: "Rural e agro", texto: "Irrigação, ordenha, granjas e armazéns. Energia do próprio sol para quem produz no campo.", foto: FOTOS.rural },
  { id: "industrial", titulo: "Indústria e usinas", texto: "Projetos de maior porte, em telhado ou solo, pensados para o consumo da operação.", foto: FOTOS.industrial },
] as const;

export const PASSOS = [
  { titulo: "Simulação e conversa", texto: "Você manda a conta de luz, a gente calcula a economia e tira as dúvidas, sem compromisso." },
  { titulo: "Visita técnica", texto: "Nossa equipe vai até o local, avalia o telhado ou o terreno, a sombra e o padrão de entrada." },
  { titulo: "Projeto sob medida", texto: "Dimensionamos o sistema para o seu consumo e apresentamos a proposta com valores e prazos claros." },
  { titulo: "Instalação", texto: "Montagem com segurança e acabamento caprichado, com acompanhamento em cada etapa." },
  { titulo: "Homologação", texto: "Cuidamos de toda a papelada com a distribuidora até a troca do medidor." },
  { titulo: "Pós-venda", texto: "Depois de ligado, seguimos por perto: acompanhamento da geração e suporte quando precisar." },
];

export const DIFERENCIAIS = [
  { titulo: `${EMPRESA.anos} anos de experiência`, texto: "Uma década levando energia solar para Catalão e cidades vizinhas." },
  { titulo: "Atendimento local", texto: "Equipe da região, que conhece o clima, os telhados e a distribuidora daqui." },
  { titulo: "Do projeto à homologação", texto: "Você fala com uma empresa só, do primeiro contato até o sistema gerando." },
  { titulo: "Proposta transparente", texto: "Valores, equipamentos e prazos por escrito, sem letras miúdas." },
];

export const PERGUNTAS = [
  { p: "Quanto eu economizo de verdade?", r: "Em geral a conta cai até cerca de 90%. Continua existindo uma parte mínima cobrada pela distribuidora (taxa de disponibilidade, iluminação pública e uso da rede). A simulação acima já considera isso." },
  { p: "Em quanto tempo o sistema se paga?", r: "Depende do tamanho e do consumo, mas costuma ficar entre 3 e 6 anos. Como os painéis duram mais de 25 anos, o restante é economia." },
  { p: "E quando está nublado ou chove?", r: "O sistema gera menos, mas continua gerando. O que sobra nos dias de sol vira crédito na distribuidora e compensa os dias fracos e a noite." },
  { p: "Preciso de bateria?", r: "Na maioria dos casos, não. O sistema fica ligado à rede e a própria distribuidora funciona como uma “bateria” de créditos por até 60 meses." },
  { p: "Quanto tempo leva para instalar?", r: "A montagem costuma levar poucos dias. O prazo total depende da aprovação do projeto pela distribuidora, e a gente acompanha tudo por você." },
  { p: "Vocês atendem a minha cidade?", r: "Atendemos Catalão e toda a região: Ipameri, Caldas Novas, Goiandira, Cumari, Três Ranchos, Ouvidor, Davinópolis e cidades vizinhas. Fale com a gente." },
  { p: "Precisa de manutenção?", r: "Pouca: limpeza dos painéis de tempos em tempos e uma olhada no inversor. No pós-venda a gente orienta e acompanha." },
];
