import { Suspense } from "react";
import { supabaseServer } from "@/lib/supabase/server";
import { usuarioAtual } from "@/lib/auth";
import { Cabecalho, Conteudo, Cartao, Carregando, Campo, Selecao, SemPermissao, TabelaSimples, Vazio, botao } from "@/components/ui";
import { FormAcao, BotaoEnviar } from "@/components/form-acao";
import { brl, numero } from "@/lib/formato";
import { salvarFornecedor, salvarKit } from "../actions";
import { BotaoAtivo } from "../ativo";
import { AbasCompras } from "../abas";
import { TIPOS_FORNECEDOR } from "@/lib/compras";

export default function PaginaCadastrosCompras() {
  return (
    <>
      <Cabecalho titulo="Compras" subtitulo="Kits prontos e fornecedores. Os kits ativos aparecem na proposta rápida, sem mostrar o custo ao vendedor." />
      <AbasCompras ativa="/compras/cadastros" />
      <Suspense fallback={<Carregando />}><Compras /></Suspense>
    </>
  );
}

async function Compras() {
  const eu = await usuarioAtual();
  if (!eu.permissoes.includes("compras.gerenciar")) return <Conteudo><SemPermissao /></Conteudo>;
  const supabase = await supabaseServer();
  const [{ data: kits }, { data: fornecedores }] = await Promise.all([
    supabase.from("kits").select("id, nome, qtd_modulos, modulo_w, modulo, inversor, custo, preco_sugerido, ativo, fornecedor:fornecedores(nome)").order("ativo", { ascending: false }).order("nome"),
    supabase.from("fornecedores").select("id, nome, tipo, cnpj, contato, telefone, email, ativo").order("ativo", { ascending: false }).order("nome"),
  ]);
  const opcoesForn = (fornecedores ?? []).filter((f) => f.ativo).map((f) => [f.id, f.nome] as [string, string]);

  return (
    <Conteudo largo>
      <Cartao titulo="Kits">
        {kits?.length ? (
          <TabelaSimples cabecalho={["Kit", "Sistema", "Inversor", "Fornecedor", "Custo", "Preço sugerido", "Margem", ""]}
            linhas={kits.map((k) => {
              const kwp = (k.qtd_modulos * k.modulo_w) / 1000;
              const margem = k.custo && k.preco_sugerido ? ((k.preco_sugerido - k.custo) / k.preco_sugerido) * 100 : null;
              return [
                <span key="n" className="font-medium text-forte-900">{k.nome}</span>,
                `${k.qtd_modulos} × ${k.modulo_w} W · ${numero(kwp, 2)} kWp${k.modulo ? ` · ${k.modulo}` : ""}`,
                k.inversor ?? "—",
                (k.fornecedor as unknown as { nome: string } | null)?.nome ?? "—",
                brl(k.custo),
                brl(k.preco_sugerido),
                margem === null ? "—" : <span key="m" className={margem < 20 ? "text-rose-700" : "text-emerald-700"}>{numero(margem, 0)}%</span>,
                <BotaoAtivo key="a" tabela="kits" id={k.id} ativo={k.ativo} />,
              ];
            })} />
        ) : <Vazio>Nenhum kit ainda. Cadastre os sistemas que você mais vende para montar propostas em segundos.</Vazio>}
      </Cartao>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Cartao titulo="Novo kit">
          <FormAcao acao={salvarKit} limpar className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Campo rotulo="Nome do kit" nome="nome" obrigatorio className="sm:col-span-2" />
              <Selecao rotulo="Fornecedor" nome="fornecedor_id" opcoes={opcoesForn} vazio="—" />
              <Campo rotulo="Qtd. de placas" nome="qtd_modulos" tipo="number" obrigatorio />
              <Campo rotulo="Watts por placa" nome="modulo_w" tipo="number" obrigatorio />
              <Campo rotulo="Placa (marca/modelo)" nome="modulo" />
              <Campo rotulo="Inversor" nome="inversor" className="sm:col-span-3" />
              <Campo rotulo="Custo (R$)" nome="custo" ajuda="Só compras e financeiro veem." />
              <Campo rotulo="Preço sugerido (R$)" nome="preco_sugerido" ajuda="Vai pronto para a proposta." />
            </div>
            <div className="flex justify-end"><BotaoEnviar className={botao.primario}>Cadastrar kit</BotaoEnviar></div>
          </FormAcao>
        </Cartao>
        <Cartao titulo="Novo fornecedor">
          <FormAcao acao={salvarFornecedor} limpar className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo rotulo="Nome" nome="nome" obrigatorio className="sm:col-span-2" />
              <Selecao rotulo="Tipo" nome="tipo" opcoes={TIPOS_FORNECEDOR} />
              <Campo rotulo="CNPJ" nome="cnpj" />
              <Campo rotulo="Contato" nome="contato" />
              <Campo rotulo="Telefone" nome="telefone" />
              <Campo rotulo="E-mail" nome="email" tipo="email" />
            </div>
            <div className="flex justify-end"><BotaoEnviar className={botao.primario}>Cadastrar fornecedor</BotaoEnviar></div>
          </FormAcao>
        </Cartao>
      </div>

      <Cartao titulo="Fornecedores">
        {fornecedores?.length ? (
          <TabelaSimples cabecalho={["Nome", "Tipo", "CNPJ", "Contato", "Telefone", "E-mail", ""]}
            linhas={fornecedores.map((f) => [
              <span key="n" className="font-medium text-forte-900">{f.nome}</span>,
              TIPOS_FORNECEDOR.find(([v]) => v === f.tipo)?.[1] ?? "—", f.cnpj ?? "—", f.contato ?? "—", f.telefone ?? "—", f.email ?? "—",
              <BotaoAtivo key="a" tabela="fornecedores" id={f.id} ativo={f.ativo} />,
            ])} />
        ) : <Vazio>Nenhum fornecedor cadastrado.</Vazio>}
      </Cartao>
    </Conteudo>
  );
}
