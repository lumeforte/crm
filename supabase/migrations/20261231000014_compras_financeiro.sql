-- Compras (fornecedores, kits) e Financeiro (custos por obra, margem, comissões).

insert into public.permissoes (papel, acao) values
  ('admin', 'compras.gerenciar'), ('admin', 'financeiro.ver'),
  ('gestor', 'compras.gerenciar'),
  ('engenharia', 'compras.gerenciar'),
  ('financeiro', 'compras.gerenciar'), ('financeiro', 'financeiro.ver')
on conflict do nothing;

-- ---------- Fornecedores ----------
create table public.fornecedores (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null,
  cnpj        text,
  contato     text,
  telefone    text,
  email       text,
  observacoes text,
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now()
);
alter table public.fornecedores enable row level security;
create policy ler on public.fornecedores for select to authenticated
  using (public.pode('compras.gerenciar') or public.pode('financeiro.ver'));
create policy gravar on public.fornecedores for all to authenticated
  using (public.pode('compras.gerenciar') and public.pode_editar())
  with check (public.pode('compras.gerenciar') and public.pode_editar());

-- ---------- Kits (sistema pronto: placas + inversor) ----------
create table public.kits (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null,
  fornecedor_id  uuid references public.fornecedores on delete set null,
  qtd_modulos    int not null check (qtd_modulos > 0),
  modulo_w       int not null check (modulo_w between 100 and 1000),
  modulo         text,                  -- marca/modelo da placa
  inversor       text,
  custo          numeric(14,2),         -- quanto a empresa paga (só compras/financeiro veem)
  preco_sugerido numeric(14,2),         -- preço de venda sugerido na proposta
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now()
);
alter table public.kits enable row level security;
create policy ler on public.kits for select to authenticated
  using (public.pode('compras.gerenciar') or public.pode('financeiro.ver'));
create policy gravar on public.kits for all to authenticated
  using (public.pode('compras.gerenciar') and public.pode_editar())
  with check (public.pode('compras.gerenciar') and public.pode_editar());

-- Para a proposta rápida: qualquer pessoa da equipe vê os kits ativos, SEM o custo.
create or replace function public.kits_para_proposta()
returns table (id uuid, nome text, qtd_modulos int, modulo_w int, modulo text, inversor text, preco_sugerido numeric)
language sql stable security definer set search_path = public as $$
  select k.id, k.nome, k.qtd_modulos, k.modulo_w, k.modulo, k.inversor, k.preco_sugerido
  from public.kits k where k.ativo and auth.uid() is not null order by k.qtd_modulos * k.modulo_w, k.nome;
$$;
revoke execute on function public.kits_para_proposta() from public, anon;
grant execute on function public.kits_para_proposta() to authenticated;

-- ---------- Custos por obra ----------
create table public.custos_obra (
  id            uuid primary key default gen_random_uuid(),
  card_id       uuid not null references public.cards on delete cascade,
  categoria     text not null check (categoria in ('kit', 'estrutura', 'mao_de_obra', 'eletrica', 'frete', 'projeto', 'impostos', 'outros')),
  descricao     text,
  fornecedor_id uuid references public.fornecedores on delete set null,
  valor         numeric(14,2) not null check (valor >= 0),
  data          date not null default current_date,
  pago          boolean not null default false,
  criado_por    uuid references public.perfis default auth.uid(),
  criado_em     timestamptz not null default now()
);
create index custos_obra_card on public.custos_obra (card_id);
alter table public.custos_obra enable row level security;
create policy ler on public.custos_obra for select to authenticated
  using ((public.pode('financeiro.ver') or public.pode('compras.gerenciar')) and public.pode_ver_card_id(card_id));
create policy gravar on public.custos_obra for all to authenticated
  using ((public.pode('financeiro.ver') or public.pode('compras.gerenciar')) and public.pode_editar() and public.pode_ver_card_id(card_id))
  with check ((public.pode('financeiro.ver') or public.pode('compras.gerenciar')) and public.pode_editar() and public.pode_ver_card_id(card_id));

-- ---------- Comissões ----------
insert into public.config (chave, valor) values ('comissoes', '{"padrao_pct": 3}'::jsonb) on conflict (chave) do nothing;

create table public.comissao_percentuais (
  perfil_id uuid primary key references public.perfis on delete cascade,
  pct       numeric(5,2) not null check (pct between 0 and 100)
);
alter table public.comissao_percentuais enable row level security;
create policy ler on public.comissao_percentuais for select to authenticated
  using (perfil_id = auth.uid() or public.pode('financeiro.ver'));
create policy gravar on public.comissao_percentuais for all to authenticated
  using (public.pode('financeiro.ver') and public.pode_editar())
  with check (public.pode('financeiro.ver') and public.pode_editar());

create or replace function public.pct_comissao(p_perfil uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((select pct from public.comissao_percentuais where perfil_id = p_perfil),
                  (select (valor->>'padrao_pct')::numeric from public.config where chave = 'comissoes'), 0);
$$;
revoke execute on function public.pct_comissao(uuid) from public, anon;

-- Comissões do período: cada vendedor vê só a própria; financeiro vê todas.
create or replace function public.comissoes_periodo(p_inicio date, p_fim date)
returns table (perfil_id uuid, nome text, vendas int, total numeric, pct numeric, comissao numeric)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome, count(c.id)::int, coalesce(sum(c.valor), 0),
         public.pct_comissao(p.id),
         round(coalesce(sum(c.valor), 0) * public.pct_comissao(p.id) / 100, 2)
  from public.perfis p
  join public.cards c on c.responsavel_id = p.id and c.situacao = 'ganho' and c.fechado_em between p_inicio and p_fim
  where auth.uid() is not null and (public.pode('financeiro.ver') or p.id = auth.uid())
  group by p.id, p.nome
  order by 6 desc;
$$;
revoke execute on function public.comissoes_periodo(date, date) from public, anon;
grant execute on function public.comissoes_periodo(date, date) to authenticated;

-- Margem por obra (vendas fechadas no período): valor − custos lançados − comissão.
create or replace function public.margem_obras(p_inicio date, p_fim date)
returns table (card_id uuid, numero bigint, cliente text, vendedor text, fechado_em date,
               valor numeric, custos numeric, comissao numeric, margem numeric, margem_pct numeric, custos_lancados int)
language sql stable security definer set search_path = public as $$
  with base as (
    select c.id, c.numero, cl.nome cliente, p.nome vendedor, c.fechado_em, coalesce(c.valor, 0) valor,
           coalesce((select sum(x.valor) from public.custos_obra x where x.card_id = c.id), 0) custos,
           (select count(*) from public.custos_obra x where x.card_id = c.id)::int n,
           round(coalesce(c.valor, 0) * public.pct_comissao(c.responsavel_id) / 100, 2) comissao
    from public.cards c
    join public.clientes cl on cl.id = c.cliente_id
    left join public.perfis p on p.id = c.responsavel_id
    where c.situacao = 'ganho' and c.fechado_em between p_inicio and p_fim
      and public.pode('financeiro.ver')
  )
  select id, numero, cliente, vendedor, fechado_em, valor, custos, comissao,
         valor - custos - comissao,
         case when valor > 0 then round((valor - custos - comissao) / valor * 100, 1) end,
         n
  from base order by fechado_em desc, numero desc;
$$;
revoke execute on function public.margem_obras(date, date) from public, anon;
grant execute on function public.margem_obras(date, date) to authenticated;
