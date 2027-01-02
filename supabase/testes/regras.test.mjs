import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

import { fileURLToPath } from "node:url";
const MIG = fileURLToPath(new URL("../migrations", import.meta.url));
const db = new PGlite();

// Simula o que o Supabase já traz pronto: schema auth, auth.uid(), papel authenticated, storage.
await db.exec(`
  create role authenticated; create role anon;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean);
`);
// Como num projeto novo do Supabase (tabelas sem acesso automático): permissões padrão dadas ANTES das migrações (as migrações podem revogar)
await db.exec(`
  grant usage on schema public, auth to authenticated, anon;
  grant execute on all functions in schema auth to authenticated, anon;
  alter default privileges in schema public grant execute on functions to authenticated, anon;
`);
for (const f of ["20261229000001_base.sql", "20261229000002_dados_iniciais.sql", "20261229000003_ajustes_seguranca.sql", "20261230000004_permissoes_tabelas.sql", "20261230000005_config_leitura.sql", "20261230000006_enviar_para_vendas_admin.sql", "20261231000007_criar_lead.sql", "20261231000008_ranking.sql", "20261231000009_contagens.sql", "20261231000010_agenda.sql", "20261231000011_excluir_card.sql", "20261231000012_assinatura.sql", "20261231000013_receber_leads.sql", "20261231000014_compras_financeiro.sql", "20261231000015_anexos_metas_contas.sql", "20261231000016_assinatura_representante.sql", "20270102000017_funil_compras.sql", "20270102000018_lead_site.sql"]) {
  await db.exec(readFileSync(`${MIG}/${f}`, "utf8"));
}

const U = {
  admin: "00000000-0000-0000-0000-00000000000a",
  vendA: "00000000-0000-0000-0000-0000000000a1",
  vendB: "00000000-0000-0000-0000-0000000000b1",
  gestor: "00000000-0000-0000-0000-0000000000c1",
  leitura: "00000000-0000-0000-0000-0000000000d1",
  sdr: "00000000-0000-0000-0000-0000000000e1",
};
const { rows: [un] } = await db.query(`insert into unidades (nome) values ('Unidade 1') returning id`);
const { rows: [un2] } = await db.query(`insert into unidades (nome) values ('Unidade 2') returning id`);
for (const [k, id] of Object.entries(U)) await db.query(`insert into auth.users (id, email) values ($1, $2)`, [id, k + "@t.com"]);
const papel = { admin: "admin", vendA: "vendedor", vendB: "vendedor", gestor: "gestor", leitura: "leitura", sdr: "sdr" };
for (const [k, id] of Object.entries(U)) await db.query(`update perfis set papel=$1, unidade_id=$2 where id=$3`, [papel[k], un.id, id]);

let ok = 0, falhas = 0;
async function como(user, sql, params) {
  await db.exec(`reset role; select set_config('app.uid', '${U[user] ?? ""}', false); set role ${user === 'anon_' ? 'anon' : 'authenticated'};`);
  try { return await db.query(sql, params); } finally { await db.exec("reset role"); }
}
async function espera(nome, fn, deveFalhar, contem) {
  try {
    const r = await fn();
    if (deveFalhar) { falhas++; console.log("FALHOU (devia dar erro):", nome); } else { ok++; console.log("ok:", nome); }
    return r;
  } catch (e) {
    if (deveFalhar && (!contem || e.message.includes(contem))) { ok++; console.log("ok:", nome, "→", e.message); }
    else { falhas++; console.log("FALHOU:", nome, "→", e.message); }
  }
}
const etapa = async (funil, nome) => (await db.query(`select id from etapas where funil_id=$1 and nome=$2`, [funil, nome])).rows[0].id;

// vendedor A cria cliente + card
const cli = (await como("vendA", `insert into clientes (nome, telefone) values ('Cliente Teste','11999999999') returning id`)).rows[0].id;
const card = (await como("vendA", `insert into cards (cliente_id, unidade_id) values ($1,$2) returning id, responsavel_id`, [cli, un.id])).rows[0];
await espera("card nasce com o criador como responsável", async () => { if (card.responsavel_id !== U.vendA) throw new Error("responsável errado"); });
await espera("vendedor A move para Novo", async () => como("vendA", `select mover_card($1,$2)`, [card.id, await etapa("vendas", "Novo")]));

await espera("vendedor B NÃO vê o card do A", async () => {
  const r = await como("vendB", `select count(*)::int n from cards where id=$1`, [card.id]);
  if (r.rows[0].n !== 0) throw new Error("vendedor B viu o card");
});
await espera("gestor da unidade vê o card", async () => {
  const r = await como("gestor", `select count(*)::int n from cards where id=$1`, [card.id]);
  if (r.rows[0].n !== 1) throw new Error("gestor não viu");
});
await espera("vendedor B não consegue mover o card do A", async () => como("vendB", `select mover_card($1,$2)`, [card.id, "00000000-0000-0000-0000-000000000000"]), true);

await espera("perda sem motivo é recusada", async () => como("vendA", `select mover_card($1,$2)`, [card.id, await etapa("vendas", "Perdido")]), true, "motivo");
await espera("update direto para 'perdido' sem motivo é recusado (constraint)", async () => como("vendA", `update cards set situacao='perdido' where id=$1`, [card.id]), true, "perda_tem_motivo");
await espera("ganho sem data é recusado", async () => como("vendA", `select mover_card($1,$2)`, [card.id, await etapa("vendas", "Venda fechada")]), true, "data");
await espera("ganho com data futura é recusado", async () => como("vendA", `select mover_card($1,$2,null,current_date+1)`, [card.id, await etapa("vendas", "Venda fechada")]), true, "futuro");
await espera("vendedor: data com mais de 45 dias é recusada", async () => como("vendA", `select mover_card($1,$2,null,current_date-60)`, [card.id, await etapa("vendas", "Venda fechada")]), true, "45 dias");
await espera("ganho válido", async () => como("vendA", `select mover_card($1,$2,null,current_date-2)`, [card.id, await etapa("vendas", "Venda fechada")]));
await espera("ganho abriu Engenharia e Pós-venda", async () => {
  const r = await como("vendA", `select funil_id from card_posicoes where card_id=$1 order by funil_id`, [card.id]);
  const f = r.rows.map((x) => x.funil_id).join(",");
  if (f !== "engenharia,posvenda,vendas") throw new Error("funis: " + f);
  const s = await como("vendA", `select situacao, fechado_em from cards where id=$1`, [card.id]);
  if (s.rows[0].situacao !== "ganho") throw new Error("situação " + s.rows[0].situacao);
});
await espera("voltar para Negociação reabre e limpa a data", async () => {
  await como("vendA", `select mover_card($1,$2)`, [card.id, await etapa("vendas", "Negociação")]);
  const s = await como("vendA", `select situacao, fechado_em from cards where id=$1`, [card.id]);
  if (s.rows[0].situacao !== "aberto" || s.rows[0].fechado_em !== null) throw new Error(JSON.stringify(s.rows[0]));
});
await espera("perda com motivo", async () => {
  await como("vendA", `select mover_card($1,$2,'preco')`, [card.id, await etapa("vendas", "Perdido")]);
  const s = await como("vendA", `select situacao, motivo_perda from cards where id=$1`, [card.id]);
  if (s.rows[0].situacao !== "perdido") throw new Error("situação " + s.rows[0].situacao);
});
await espera("histórico registra as mudanças de etapa", async () => {
  const r = await como("vendA", `select count(*)::int n from card_eventos where card_id=$1`, [card.id]);
  if (r.rows[0].n < 3) throw new Error("eventos: " + r.rows[0].n);
});

await espera("atividade atualiza último contato", async () => {
  await como("vendA", `insert into atividades (card_id, tipo) values ($1,'ligacao')`, [card.id]);
  const s = await como("vendA", `select ultimo_contato_em from cards where id=$1`, [card.id]);
  if (!s.rows[0].ultimo_contato_em) throw new Error("não atualizou");
});

await espera("vendedor NÃO consegue virar admin", async () => como("vendA", `update perfis set papel='admin' where id=$1`, [U.vendA]), true, "permissão");
await espera("vendedor pode mudar o próprio telefone", async () => como("vendA", `update perfis set telefone='1' where id=$1`, [U.vendA]));
await espera("admin promove vendedor B a gestor", async () => como("admin", `update perfis set papel='gestor' where id=$1`, [U.vendB]));
await espera("vendedor lê as metas e premissas (para a proposta)", async () => {
  const r = await como("vendA", `select count(*)::int n from config`);
  if (r.rows[0].n < 2) throw new Error("não leu config");
});
await espera("vendedor NÃO altera as configurações", async () => {
  const r = await como("vendA", `update config set valor = '{}'::jsonb returning chave`);
  if (r.rows.length) throw new Error("alterou config");
});
await espera("vendedor NÃO exclui card", async () => {
  const r = await como("vendA", `delete from cards where id=$1 returning id`, [card.id]);
  if (r.rows.length !== 0) throw new Error("excluiu");
});
await espera("leitura NÃO cria card", async () => como("leitura", `insert into cards (cliente_id, unidade_id) values ($1,$2)`, [cli, un.id]), true);
await espera("leitura NÃO move card", async () => como("leitura", `select mover_card($1,$2)`, [card.id, await etapa("vendas", "Novo")]), true, "leitura");

// contrato assinado travado
const modelo = (await db.query(`select id from contrato_modelos where ativo`)).rows[0].id;
const ct = (await como("vendA", `insert into contratos (card_id, modelo_id, dados) values ($1,$2,'{}') returning id, numero`, [card.id, modelo])).rows[0];
await espera("contrato recebe número da sequência", async () => { if (!ct.numero) throw new Error("sem número"); });
await espera("contrato vira assinado", async () => como("vendA", `update contratos set status='assinado', assinado_em=now() where id=$1`, [ct.id]));
await espera("contrato assinado NÃO pode ser alterado", async () => como("admin", `update contratos set dados='{"x":1}' where id=$1`, [ct.id]), true, "assinado");
await espera("contrato assinado NÃO pode ser apagado (nem pelo dono do banco)", () => db.query(`delete from contratos where id=$1`, [ct.id]), true, "assinado");

// cards em outra unidade
const cli2 = (await como("admin", `insert into clientes (nome) values ('Outro') returning id`)).rows[0].id;
const card2 = (await como("admin", `insert into cards (cliente_id, unidade_id, responsavel_id) values ($1,$2,$3) returning id`, [cli2, un2.id, U.admin])).rows[0].id;
await espera("gestor da unidade 1 NÃO vê card da unidade 2", async () => {
  const r = await como("gestor", `select count(*)::int n from cards where id=$1`, [card2]);
  if (r.rows[0].n !== 0) throw new Error("viu");
});
await espera("vendedor NÃO vê cliente de outro card", async () => {
  const r = await como("vendA", `select count(*)::int n from clientes where id=$1`, [cli2]);
  if (r.rows[0].n !== 0) throw new Error("viu");
});


await espera("visitante sem login NÃO executa funções do banco", () => como("anon_", `select public.pode('config.editar')`), true, "permission denied");
await espera("visitante sem login NÃO lê tabelas", () => como("anon_", "select * from clientes"), true, "permission denied");

// SDR qualifica e passa o lead para o admin (equipe pequena: o dono também vende)
const leadCli = (await como("sdr", `insert into clientes (nome, telefone) values ('Lead SDR','11988887777') returning id`)).rows[0].id;
const lead = (await como("sdr", `insert into cards (cliente_id, unidade_id) values ($1,$2) returning id`, [leadCli, un.id])).rows[0];
await espera("SDR põe o lead no funil de leads", async () => como("sdr", `select mover_card($1,$2)`, [lead.id, await etapa("leads", "Entrada")]));
await espera("SDR envia o lead para o admin vender", async () => como("sdr", `select enviar_para_vendas($1,$2,null)`, [lead.id, U.admin]));
await espera("o lead aparece em Vendas e fica como convertido em Leads", async () => {
  const r = await db.query(`select cp.funil_id, e.tipo from card_posicoes cp join etapas e on e.id = cp.etapa_id where cp.card_id=$1 order by 1`, [lead.id]);
  const m = Object.fromEntries(r.rows.map((x) => [x.funil_id, x.tipo]));
  if (m.vendas !== "normal" || m.leads !== "ganho") throw new Error(JSON.stringify(m));
});
await espera("NÃO envia lead para quem é só leitura", async () => como("sdr", `select enviar_para_vendas($1,$2,null)`, [lead.id, U.leitura]), true, "Vendedor inválido");

// criar lead numa ida só
await espera("vendedor cria lead com criar_lead", async () => {
  const id = (await como("vendA", `select criar_lead('Lead Rápido','11977776666','leads','indicacao',350) id`)).rows[0].id;
  const r = await db.query(`select c.responsavel_id, cp.funil_id, e.ordem from cards c join card_posicoes cp on cp.card_id=c.id join etapas e on e.id=cp.etapa_id where c.id=$1`, [id]);
  if (r.rows.length !== 1 || r.rows[0].funil_id !== "leads" || r.rows[0].responsavel_id !== U.vendA) throw new Error(JSON.stringify(r.rows));
});
await espera("criar_lead sem telefone não deixa cliente solto", async () => {
  await como("vendA", `select criar_lead('Sem Fone','','leads')`).catch(() => {});
  const r = await db.query(`select count(*)::int n from clientes where nome='Sem Fone'`);
  if (r.rows[0].n !== 0) throw new Error("sobrou cliente");
});
await espera("somente leitura não cria lead", async () => como("leitura", `select criar_lead('X','1','leads')`), true);
await espera("anônimo não chama criar_lead", async () => como("anon_", `select criar_lead('X','1','leads')`), true);

// ranking
await db.query(`update cards set situacao='ganho', fechado_em=current_date, valor=20000 where id=$1`, [card.id]);
await db.query(`update perfis set papel='vendedor' where id=$1`, [U.vendB]); // um teste acima promoveu o B a gestor
await espera("vendedor B vê o ranking com o A em 1º, mas sem o valor dele", async () => {
  const r = (await como("vendB", `select * from ranking_vendedores(current_date - 30, current_date)`)).rows;
  const a = r.find((x) => x.perfil_id === U.vendA), b = r.find((x) => x.perfil_id === U.vendB);
  if (!a || !b) throw new Error("faltou alguém: " + JSON.stringify(r));
  if (r[0].perfil_id !== U.vendA || a.vendas !== 1) throw new Error("ordem/qtd errada");
  if (a.total !== null) throw new Error("vendedor viu valor do colega");
  if (b.total === null || !b.eu) throw new Error("não viu o próprio valor");
});
await espera("gestor vê o valor de todos no ranking", async () => {
  const r = (await como("gestor", `select * from ranking_vendedores(current_date - 30, current_date)`)).rows;
  if (Number(r.find((x) => x.perfil_id === U.vendA)?.total) !== 20000) throw new Error(JSON.stringify(r));
});
await espera("anônimo não vê ranking", async () => como("anon_", `select * from ranking_vendedores(current_date - 30, current_date)`), true);

// contagens do dia
await espera("vendedor registra +1 visita", async () => como("vendA", `insert into contagens (tipo) values ('visita')`));
await espera("vendedor não registra em nome de outro", async () => como("vendA", `insert into contagens (autor_id, tipo) values ($1, 'visita')`, [U.sdr]), true);
await espera("vendedor B não vê as contagens do A", async () => {
  const r = await como("vendB", `select count(*)::int n from contagens`);
  if (r.rows[0].n !== 0) throw new Error("viu");
});
await espera("vendedor desfaz (−1) a própria contagem", async () => {
  const r = await como("vendA", `delete from contagens where tipo='visita' returning id`);
  if (r.rows.length !== 1) throw new Error("não apagou");
});
await espera("somente leitura não registra contagem", async () => como("leitura", `insert into contagens (tipo) values ('ligacao')`), true);

// conflito de agenda
await espera("acha conflito de horário do mesmo vendedor", async () => {
  const c2 = (await como("vendA", `select criar_lead('Agenda X','11900000000','vendas') id`)).rows[0].id;
  await como("vendA", `update cards set agendado_em = '2027-01-10 14:00-03' where id=$1`, [c2]);
  const r = await como("sdr", `select * from conflitos_agenda($1, '2027-01-10 14:30-03')`, [U.vendA]);
  if (r.rows.length !== 1 || r.rows[0].cliente !== "Agenda X") throw new Error(JSON.stringify(r.rows));
  const r2 = await como("sdr", `select * from conflitos_agenda($1, '2027-01-10 16:00-03')`, [U.vendA]);
  if (r2.rows.length !== 0) throw new Error("conflito falso");
});

// excluir card
await espera("vendedor não exclui card", async () => {
  const id = (await como("vendA", `select criar_lead('Excluir Y','11911111111','leads') id`)).rows[0].id;
  globalThis.cardExcluir = id;
  await como("vendA", `select excluir_card($1)`, [id]);
}, true, "permissão");
await espera("admin exclui card e o cliente sem outros cards", async () => {
  await como("admin", `select excluir_card($1)`, [globalThis.cardExcluir]);
  const r = await db.query(`select (select count(*)::int from cards where id=$1) c, (select count(*)::int from clientes where nome='Excluir Y') cl`, [globalThis.cardExcluir]);
  if (r.rows[0].c !== 0 || r.rows[0].cl !== 0) throw new Error(JSON.stringify(r.rows));
});

// assinatura eletrônica
{
  const cid = (await como("vendA", `select criar_lead('Assina Z','11922222222','vendas') id`)).rows[0].id;
  const mod = (await db.query(`select id from contrato_modelos where ativo limit 1`)).rows[0].id;
  const ct = (await como("vendA", `insert into contratos (card_id, modelo_id, dados) values ($1,$2,'{"cliente":{"documento":"123.456.789-09"}}') returning id`, [cid, mod])).rows[0].id;
  let token;
  await espera("vendedor gera link de assinatura", async () => {
    token = (await como("vendA", `insert into assinaturas (contrato_id, texto_sha256) values ($1,'abc') returning token`, [ct])).rows[0].token;
    if (token.length !== 64) throw new Error("token curto");
  });
  await espera("vendedor B não vê o link do A", async () => {
    const r = await como("vendB", `select count(*)::int n from assinaturas where contrato_id=$1`, [ct]);
    if (r.rows[0].n !== 0) throw new Error("viu");
  });
  await espera("anônimo não lê a tabela de assinaturas", async () => como("anon_", `select * from assinaturas`), true);
  await espera("anônimo abre o contrato pelo token", async () => {
    const r = await como("anon_", `select * from contrato_para_assinar($1)`, [token]);
    if (r.rows[0]?.situacao !== "pendente") throw new Error(JSON.stringify(r.rows));
  });
  await espera("token errado não abre nada", async () => {
    const r = await como("anon_", `select * from contrato_para_assinar($1)`, ["0".repeat(64)]);
    if (r.rows.length) throw new Error("abriu");
  });
  await espera("CPF diferente não assina", async () => como("anon_", `select assinar_contrato($1,'Fulano de Tal','111.111.111-11','1.2.3.4','teste')`, [token]), true, "não confere");
  await espera("cliente assina com o CPF do contrato", async () => {
    await como("anon_", `select assinar_contrato($1,'Fulano de Tal','12345678909','1.2.3.4','teste')`, [token]);
    const r = await db.query(`select status, pdf_sha256 from contratos where id=$1`, [ct]);
    if (r.rows[0].status !== "assinado" || r.rows[0].pdf_sha256 !== "abc") throw new Error(JSON.stringify(r.rows));
  });
  await espera("não assina duas vezes", async () => como("anon_", `select assinar_contrato($1,'Fulano de Tal','12345678909','1.2.3.4','x')`, [token]), true, "já foi assinado");
  await espera("contrato assinado não muda", async () => como("admin", `update contratos set dados='{}' where id=$1`, [ct]), true, "não pode ser alterado");
}

// leads automáticos
await db.query(`update config set valor = jsonb_build_object('chave_sha256', encode(sha256(convert_to('segredo-teste','UTF8')),'hex'), 'unidade_id', $1::text) where chave='integracao_leads'`, [un.id]);
await espera("chave errada não cria lead", async () => como("anon_", `select receber_lead('errada','Site Um','11955550000')`), true, "Chave inválida");
await espera("site cria lead com a chave certa", async () => {
  const id = (await como("anon_", `select receber_lead('segredo-teste','Site Um','(11) 95555-0000','a@b.com','anuncio','quero orçamento') id`)).rows[0].id;
  const r = await db.query(`select c.origem, c.unidade_id, cp.funil_id from cards c join card_posicoes cp on cp.card_id=c.id where c.id=$1`, [id]);
  if (r.rows[0]?.funil_id !== "leads" || r.rows[0].origem !== "anuncio" || r.rows[0].unidade_id !== un.id) throw new Error(JSON.stringify(r.rows));
  globalThis.leadSite = id;
});
await espera("mesmo telefone não duplica", async () => {
  const id = (await como("anon_", `select receber_lead('segredo-teste','Site Um de novo','11955550000') id`)).rows[0].id;
  if (id !== globalThis.leadSite) throw new Error("duplicou");
});
await espera("SDR da unidade vê o lead do site", async () => {
  const r = await como("sdr", `select count(*)::int n from cards where id=$1`, [globalThis.leadSite]);
  if (r.rows[0].n !== 1) throw new Error("não viu");
});

// compras e financeiro
await espera("vendedor não cadastra fornecedor", async () => como("vendA", `insert into fornecedores (nome) values ('X')`), true);
await espera("admin cadastra fornecedor e kit", async () => {
  const f = (await como("admin", `insert into fornecedores (nome) values ('Distribuidora Teste') returning id`)).rows[0].id;
  await como("admin", `insert into kits (nome, fornecedor_id, qtd_modulos, modulo_w, inversor, custo, preco_sugerido) values ('Kit 10',$1,10,600,'Inv 5k',9000,16000)`, [f]);
});
await espera("vendedor não lê a tabela de kits (custo)", async () => {
  const r = await como("vendA", `select count(*)::int n from kits`);
  if (r.rows[0].n !== 0) throw new Error("viu custo");
});
await espera("vendedor vê kits para proposta sem custo", async () => {
  const r = await como("vendA", `select * from kits_para_proposta()`);
  if (r.rows.length !== 1 || "custo" in r.rows[0] || Number(r.rows[0].preco_sugerido) !== 16000) throw new Error(JSON.stringify(r.rows));
});
{
  const venda = (await db.query(`select id, responsavel_id from cards where situacao='ganho' and valor > 0 order by fechado_em desc limit 1`)).rows[0];
  await espera("vendedor não lança custo de obra", async () => como("vendA", `insert into custos_obra (card_id, categoria, valor) values ($1,'kit',100)`, [venda.id]), true);
  await espera("admin lança custo e vê margem", async () => {
    await como("admin", `insert into custos_obra (card_id, categoria, valor) values ($1,'kit',10000)`, [venda.id]);
    const r = await como("admin", `select * from margem_obras(current_date - 30, current_date) where card_id=$1`, [venda.id]);
    const m = r.rows[0];
    if (!m || Number(m.custos) !== 10000 || Number(m.margem) !== Number(m.valor) - 10000 - Number(m.comissao)) throw new Error(JSON.stringify(r.rows));
  });
  await espera("vendedor não vê margem", async () => {
    const r = await como("vendA", `select count(*)::int n from margem_obras(current_date - 30, current_date)`);
    if (r.rows[0].n !== 0) throw new Error("viu");
  });
  await espera("comissão usa % padrão e % individual", async () => {
    await como("admin", `insert into comissao_percentuais (perfil_id, pct) values ($1, 5)`, [venda.responsavel_id]);
    const r = await como("admin", `select * from comissoes_periodo(current_date - 30, current_date) where perfil_id=$1`, [venda.responsavel_id]);
    if (Number(r.rows[0].pct) !== 5 || Number(r.rows[0].comissao) !== Math.round(Number(r.rows[0].total) * 5) / 100) throw new Error(JSON.stringify(r.rows));
  });
  await espera("vendedor só vê a própria comissão", async () => {
    const r = await como("vendB", `select perfil_id from comissoes_periodo(current_date - 365, current_date)`);
    if (r.rows.some((x) => x.perfil_id !== U.vendB)) throw new Error("viu de outro");
  });
  await espera("vendedor não muda o próprio %", async () => como("vendA", `insert into comissao_percentuais (perfil_id, pct) values ($1, 50) on conflict (perfil_id) do update set pct=50`, [U.vendA]), true);
}

// anexos
{
  const cid = (await como("vendA", `select criar_lead('Anexo A','11933330000','vendas') id`)).rows[0].id;
  await espera("vendedor anexa arquivo no próprio card", async () =>
    como("vendA", `insert into anexos (card_id, nome, caminho, categoria) values ($1::uuid,'conta.pdf',$2,'conta_luz')`, [cid, cid + '/conta.pdf']));
  await espera("caminho fora da pasta do card é recusado", async () =>
    como("vendA", `insert into anexos (card_id, nome, caminho) values ($1,'x.pdf','outra/x.pdf')`, [cid]), true);
  await espera("vendedor B não vê anexo do card do A", async () => {
    const r = await como("vendB", `select count(*)::int n from anexos where card_id=$1`, [cid]);
    if (r.rows[0].n !== 0) throw new Error("viu");
  });
  await espera("vendedor B não anexa no card do A", async () =>
    como("vendB", `insert into anexos (card_id, nome, caminho) values ($1::uuid,'y.pdf',$2)`, [cid, cid + '/y.pdf']), true);
}
// modelo de contrato ganhou a qualificação PF/PJ
await espera("modelo ativo usa cliente.qualificacao", async () => {
  const r = await db.query(`select count(*)::int n, bool_and(corpo like '%{{cliente.qualificacao}}%') q from contrato_modelos where ativo`);
  if (r.rows[0].n !== 1 || !r.rows[0].q) throw new Error(JSON.stringify(r.rows));
});
// metas por mês
await espera("meta: unidade > mês > padrão", async () => {
  await db.query(`update config set valor = valor || '{"faturamento_mensal_unidade": 100, "faturamento_mensal_vendedor": 10}' where chave='metas'`);
  await como("admin", `insert into metas_mes (mes, faturamento_unidade, faturamento_vendedor) values ('2027-03', 200, 20)`);
  await como("admin", `insert into metas_mes (mes, unidade_id, faturamento_unidade) values ('2027-03', $1, 300)`, [un.id]);
  const a = (await como("vendA", `select * from meta_do_mes('2027-02', $1)`, [un.id])).rows[0];
  const b = (await como("vendA", `select * from meta_do_mes('2027-03', null)`)).rows[0];
  const c = (await como("vendA", `select * from meta_do_mes('2027-03', $1)`, [un.id])).rows[0];
  if (Number(a.faturamento_unidade) !== 100 || Number(b.faturamento_unidade) !== 200 || Number(c.faturamento_unidade) !== 300 || Number(c.faturamento_vendedor) !== 20)
    throw new Error(JSON.stringify([a, b, c]));
});
await espera("vendedor não muda meta", async () => como("vendA", `insert into metas_mes (mes, faturamento_unidade) values ('2027-04', 1)`), true);
await espera("ranking por unidade lista as unidades", async () => {
  const r = await como("admin", `select * from ranking_unidades(current_date - 365, current_date)`);
  if (!r.rows.length || r.rows[0].total === null) throw new Error(JSON.stringify(r.rows));
});
// contas a pagar
await espera("vendedor não vê contas a pagar", async () => {
  await como("admin", `insert into contas_pagar (descricao, valor, vencimento) values ('Aluguel avulso', 3000, current_date)`);
  const r = await como("vendA", `select count(*)::int n from contas_pagar`);
  if (r.rows[0].n !== 0) throw new Error("viu");
});
await espera("contas fixas geram uma vez por mês, dia 31 vira fim do mês", async () => {
  await como("admin", `insert into contas_fixas (descricao, valor, dia_vencimento) values ('Internet', 150, 31)`);
  const n1 = (await como("admin", `select gerar_contas_fixas('2027-04') n`)).rows[0].n;
  const n2 = (await como("admin", `select gerar_contas_fixas('2027-04') n`)).rows[0].n;
  const v = (await db.query(`select vencimento::text v from contas_pagar where mes_fixa='2027-04'`)).rows[0].v;
  if (n1 !== 1 || n2 !== 0 || v !== "2027-04-30") throw new Error(JSON.stringify({ n1, n2, v }));
});
await espera("vendedor não gera contas fixas", async () => como("vendA", `select gerar_contas_fixas('2027-05')`), true);

// contrato PJ: o representante assina com o próprio CPF
{
  const cid = (await como("vendA", `select criar_lead('Empresa PJ','11944440000','vendas') id`)).rows[0].id;
  const mod = (await db.query(`select id from contrato_modelos where ativo limit 1`)).rows[0].id;
  const ct = (await como("vendA", `insert into contratos (card_id, modelo_id, dados) values ($1,$2,'{"cliente":{"documento":"11.222.333/0001-81","representante_cpf":"529.982.247-25"}}') returning id`, [cid, mod])).rows[0].id;
  const tk = (await como("vendA", `insert into assinaturas (contrato_id, texto_sha256) values ($1,'abc') returning token`, [ct])).rows[0].token;
  await espera("CPF qualquer não assina contrato PJ", async () => como("anon_", `select assinar_contrato($1,'Fulano Representante','111.111.111-11','1.1.1.1','t')`, [tk]), true, "não confere");
  await espera("representante assina com o próprio CPF", async () => como("anon_", `select assinar_contrato($1,'Fulano Representante','52998224725','1.1.1.1','t')`, [tk]));
}

// funil de compras
{
  const cid = (await como("vendA", `select criar_lead('Cliente Compra','11933330000','vendas') id`)).rows[0].id;
  await como("vendA", `select mover_card($1,$2,null,current_date)`, [cid, await etapa("vendas", "Venda fechada")]);
  const ped = await espera("venda fechada entra na fila de compras", async () => {
    const r = await como("gestor", `select id, status from pedidos_kit where card_id=$1::uuid`, [cid]);
    if (r.rows[0]?.status !== "a_comprar") throw new Error(JSON.stringify(r.rows));
    return r.rows[0].id;
  });
  await espera("vendedor não vê o pedido (custo)", async () => {
    const r = await como("vendA", `select count(*)::int n from pedidos_kit where card_id=$1::uuid`, [cid]);
    if (r.rows[0].n !== 0) throw new Error("viu");
  });
  await espera("vendedor vê só a situação do kit do cliente dele", async () => {
    const r = await como("vendA", `select * from situacao_kits(array[$1::uuid])`, [cid]);
    if (r.rows[0]?.status !== "a_comprar") throw new Error(JSON.stringify(r.rows));
    const b = await como("vendB", `select * from situacao_kits(array[$1::uuid])`, [cid]);
    if (b.rows.length) throw new Error("vendedor B viu");
  });
  const f1 = (await como("gestor", `insert into fornecedores (nome) values ('Distribuidora Um') returning id`)).rows[0].id;
  const f2 = (await como("gestor", `insert into fornecedores (nome) values ('Distribuidora Dois') returning id`)).rows[0].id;
  await espera("vendedor não lança cotação", async () => como("vendA", `insert into cotacoes (pedido_id, fornecedor_id, valor) values ($1::uuid,$2::uuid,1)`, [ped, f1]), true);
  await espera("cotações de duas distribuidoras", async () => {
    await como("gestor", `insert into cotacoes (pedido_id, fornecedor_id, valor, prazo_dias) values ($1::uuid,$2::uuid,16000,10)`, [ped, f1]);
    await como("gestor", `insert into cotacoes (pedido_id, fornecedor_id, valor, prazo_dias) values ($1::uuid,$2::uuid,15000,15)`, [ped, f2]);
  });
  await espera("só uma cotação escolhida por pedido", async () => {
    await como("gestor", `update cotacoes set escolhida=true where pedido_id=$1::uuid`, [ped]);
  }, true);
  await espera("pedido sem fornecedor é recusado", async () => como("gestor", `update pedidos_kit set status='comprado' where id=$1::uuid`, [ped]), true, "pedido_tem_fornecedor");
  await espera("pedido feito lança custo da obra e conta a pagar", async () => {
    await como("gestor", `update pedidos_kit set status='comprado', fornecedor_id=$2::uuid, valor=15000, pedido_em=current_date, vencimento=current_date+28 where id=$1::uuid`, [ped, f2]);
    const c = (await db.query(`select categoria, valor from custos_obra where card_id=$1::uuid`, [cid])).rows;
    const p = (await db.query(`select c.valor, c.categoria from pedidos_kit k join contas_pagar c on c.id=k.conta_id where k.id=$1::uuid`, [ped])).rows;
    if (c.length !== 1 || c[0].categoria !== "kit" || Number(c[0].valor) !== 15000 || Number(p[0]?.valor) !== 15000 || p[0].categoria !== "fornecedores")
      throw new Error(JSON.stringify({ c, p }));
  });
  await espera("faturado sem NF é recusado", async () => como("gestor", `update pedidos_kit set status='faturado' where id=$1::uuid`, [ped]), true, "faturado_tem_nf");
  await espera("mudar o valor atualiza custo e conta (sem duplicar)", async () => {
    await como("gestor", `update pedidos_kit set valor=14000 where id=$1::uuid`, [ped]);
    const c = (await db.query(`select valor from custos_obra where card_id=$1::uuid`, [cid])).rows;
    const p = (await db.query(`select c.valor from pedidos_kit k join contas_pagar c on c.id=k.conta_id where k.id=$1::uuid`, [ped])).rows;
    if (c.length !== 1 || Number(c[0].valor) !== 14000 || Number(p[0].valor) !== 14000) throw new Error(JSON.stringify({ c, p }));
  });
  await espera("entregue avisa a Engenharia no histórico do cliente", async () => {
    await como("gestor", `update pedidos_kit set status='recebido', nf_numero='123', faturado_em=current_date, recebido_em=current_date where id=$1::uuid`, [ped]);
    const r = await como("vendA", `select count(*)::int n from card_eventos where card_id=$1::uuid and descricao like 'Kit entregue%'`, [cid]);
    if (r.rows[0].n !== 1) throw new Error("sem aviso");
  });
  await espera("venda desfeita sai da fila se nada foi comprado", async () => {
    const c2 = (await como("vendA", `select criar_lead('Cliente Desfeito','11933331111','vendas') id`)).rows[0].id;
    await como("vendA", `select mover_card($1,$2,null,current_date)`, [c2, await etapa("vendas", "Venda fechada")]);
    await como("vendA", `select mover_card($1,$2)`, [c2, await etapa("vendas", "Negociação")]);
    const r = await db.query(`select count(*)::int n from pedidos_kit where card_id=$1::uuid`, [c2]);
    if (r.rows[0].n !== 0) throw new Error("continuou na fila");
  });
  await espera("compra de material com obra e vencimento gera custo e conta; apagar tira os dois", async () => {
    const m = (await como("gestor", `insert into compras_materiais (descricao, categoria, card_id, valor, vencimento) values ('Trilhos', 'estrutura', $1::uuid, 800, current_date+10) returning id, custo_id, conta_id`, [cid])).rows[0];
    const c = (await db.query(`select categoria, valor from custos_obra where id=$1::uuid`, [m.custo_id])).rows[0];
    if (c?.categoria !== "estrutura" || Number(c.valor) !== 800 || !m.conta_id) throw new Error(JSON.stringify({ m, c }));
    await como("gestor", `delete from compras_materiais where id=$1::uuid`, [m.id]);
    const r = (await db.query(`select (select count(*) from custos_obra where id=$1::uuid)::int a, (select count(*) from contas_pagar where id=$2::uuid)::int b`, [m.custo_id, m.conta_id])).rows[0];
    if (r.a !== 0 || r.b !== 0) throw new Error(JSON.stringify(r));
  });
  await espera("vendedor não registra compra de material", async () => como("vendA", `insert into compras_materiais (descricao, valor) values ('x', 1)`), true);
}

// formulário do site (sem chave, sem login)
await espera("site: telefone inválido é recusado", async () => como("anon_", `select receber_lead_site('Maria','123')`), true, "WhatsApp válido");
await espera("site: nome vazio é recusado", async () => como("anon_", `select receber_lead_site(' ','64999990000')`), true, "nome");
await espera("site: cria lead no funil Leads com conta e cidade", async () => {
  await como("anon_", `select receber_lead_site('Maria Site','(64) 99999-1111','Catalão',450,'residencial',true)`);
  const r = (await db.query(`select c.origem, c.conta_luz, c.observacoes, cl.cidade, cl.consentimento_marketing, cp.funil_id, (select count(*)::int from card_eventos e where e.card_id=c.id and e.tipo='lead') ev
    from cards c join clientes cl on cl.id=c.cliente_id join card_posicoes cp on cp.card_id=c.id where cl.nome='Maria Site'`)).rows;
  const x = r[0];
  if (r.length !== 1 || x.origem !== "site" || Number(x.conta_luz) !== 450 || x.cidade !== "Catalão" || !x.consentimento_marketing || x.funil_id !== "leads" || x.ev !== 1 || !x.observacoes.includes("residencial") || !x.observacoes.includes("R$ 450,00")) throw new Error(JSON.stringify(r));
});
await espera("site: mesmo telefone não duplica e para de registrar após 3 envios", async () => {
  for (let i = 0; i < 4; i++) await como("anon_", `select receber_lead_site('Maria de novo','64999991111')`);
  const r = (await db.query(`select count(distinct c.id)::int cards, count(e.id)::int ev from cards c join clientes cl on cl.id=c.cliente_id left join card_eventos e on e.card_id=c.id and e.tipo='lead' where regexp_replace(cl.telefone,'\\D','','g')='64999991111'`)).rows[0];
  if (r.cards !== 1 || r.ev !== 3) throw new Error(JSON.stringify(r));
});
await espera("site: anônimo não lê os leads", async () => {
  await como("anon_", `select count(*)::int n from cards`);
}, true, "permission denied");

console.log(`\n${ok} passaram, ${falhas} falharam`);
process.exit(falhas ? 1 : 0);
