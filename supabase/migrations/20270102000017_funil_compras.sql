-- Funil de compras: cada venda fechada vira um pedido de kit que anda por
-- A comprar → Em cotação → Pedido feito → Faturado → Em trânsito → Entregue.
-- Cotações por distribuidora, compras de materiais avulsas e ligação automática
-- com Custos de obra e Contas a pagar.

-- ---------- Tipo de fornecedor ----------
alter table public.fornecedores add column if not exists tipo text not null default 'distribuidora'
  check (tipo in ('distribuidora', 'prestador', 'material', 'outro'));

-- NF da distribuidora fica junto dos arquivos do cliente
alter table public.anexos drop constraint if exists anexos_categoria_check;
alter table public.anexos add constraint anexos_categoria_check
  check (categoria in ('conta_luz', 'documento', 'telhado', 'projeto', 'homologacao', 'instalacao', 'nota_fiscal', 'outro'));

-- ---------- Pedido do kit (um por venda) ----------
create table public.pedidos_kit (
  id               uuid primary key default gen_random_uuid(),
  card_id          uuid not null unique references public.cards on delete cascade,
  unidade_id       uuid references public.unidades on delete set null,
  status           text not null default 'a_comprar'
                   check (status in ('a_comprar', 'cotando', 'comprado', 'faturado', 'em_transito', 'recebido', 'arquivado')),
  status_em        timestamptz not null default now(),   -- desde quando está na etapa
  kwp              numeric(8,2),
  descricao        text,                                 -- o que comprar (placas, inversor, estrutura)
  fornecedor_id    uuid references public.fornecedores on delete set null,
  valor            numeric(14,2) check (valor >= 0),
  pedido_numero    text,
  pedido_em        date,
  vencimento       date,                                 -- vencimento do pagamento à distribuidora
  nf_numero        text,
  faturado_em      date,
  transportadora   text,
  rastreio         text,
  despachado_em    date,
  previsao_entrega date,
  recebido_em      date,
  observacoes      text,
  custo_id         uuid references public.custos_obra on delete set null,
  conta_id         uuid references public.contas_pagar on delete set null,
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now(),
  -- cada etapa exige o que a define (vale também para quem chama a API direto)
  constraint pedido_tem_fornecedor check (status not in ('comprado', 'faturado', 'em_transito', 'recebido') or (fornecedor_id is not null and valor is not null and pedido_em is not null)),
  constraint faturado_tem_nf       check (status not in ('faturado', 'em_transito', 'recebido') or (nf_numero is not null and faturado_em is not null)),
  constraint transito_tem_despacho check (status <> 'em_transito' or despachado_em is not null),
  constraint entregue_tem_data     check (status <> 'recebido' or recebido_em is not null)
);
create index pedidos_kit_status on public.pedidos_kit (status);
alter table public.pedidos_kit enable row level security;
create policy ler on public.pedidos_kit for select to authenticated
  using ((public.pode('compras.gerenciar') or public.pode('financeiro.ver')) and public.pode_ver_card_id(card_id));
create policy gravar on public.pedidos_kit for all to authenticated
  using (public.pode('compras.gerenciar') and public.pode_editar() and public.pode_ver_card_id(card_id))
  with check (public.pode('compras.gerenciar') and public.pode_editar() and public.pode_ver_card_id(card_id));

-- ---------- Cotações ----------
create table public.cotacoes (
  id            uuid primary key default gen_random_uuid(),
  pedido_id     uuid not null references public.pedidos_kit on delete cascade,
  fornecedor_id uuid not null references public.fornecedores on delete cascade,
  valor         numeric(14,2) not null check (valor >= 0),
  prazo_dias    int check (prazo_dias >= 0),
  condicao      text,           -- à vista, boleto 28 dias, cartão…
  descricao     text,           -- marca/modelo oferecidos
  escolhida     boolean not null default false,
  criado_por    uuid references public.perfis default auth.uid(),
  criado_em     timestamptz not null default now(),
  unique (pedido_id, fornecedor_id)
);
create unique index cotacoes_uma_escolhida on public.cotacoes (pedido_id) where escolhida;
alter table public.cotacoes enable row level security;
create policy ler on public.cotacoes for select to authenticated
  using (exists (select 1 from public.pedidos_kit p where p.id = pedido_id));   -- herda a regra do pedido
create policy gravar on public.cotacoes for all to authenticated
  using (public.pode('compras.gerenciar') and public.pode_editar() and exists (select 1 from public.pedidos_kit p where p.id = pedido_id))
  with check (public.pode('compras.gerenciar') and public.pode_editar() and exists (select 1 from public.pedidos_kit p where p.id = pedido_id));

-- ---------- Compras de materiais (avulsas) ----------
create table public.compras_materiais (
  id            uuid primary key default gen_random_uuid(),
  descricao     text not null,
  categoria     text not null default 'outros' check (categoria in ('estrutura', 'eletrica', 'ferramentas', 'frete', 'mao_de_obra', 'outros')),
  fornecedor_id uuid references public.fornecedores on delete set null,
  card_id       uuid references public.cards on delete set null,     -- obra (opcional)
  unidade_id    uuid references public.unidades on delete set null,
  valor         numeric(14,2) not null check (valor >= 0),
  comprado_em   date not null default current_date,
  vencimento    date,
  nf_numero     text,
  recebido_em   date,
  custo_id      uuid references public.custos_obra on delete set null,
  conta_id      uuid references public.contas_pagar on delete set null,
  criado_por    uuid references public.perfis default auth.uid(),
  criado_em     timestamptz not null default now()
);
alter table public.compras_materiais enable row level security;
create policy ler on public.compras_materiais for select to authenticated
  using ((public.pode('compras.gerenciar') or public.pode('financeiro.ver')) and (card_id is null or public.pode_ver_card_id(card_id)));
create policy gravar on public.compras_materiais for all to authenticated
  using (public.pode('compras.gerenciar') and public.pode_editar() and (card_id is null or public.pode_ver_card_id(card_id)))
  with check (public.pode('compras.gerenciar') and public.pode_editar() and (card_id is null or public.pode_ver_card_id(card_id)));

-- ---------- Venda fechada → kit na fila; venda desfeita → sai da fila se nada foi feito ----------
create or replace function public.fila_compras_no_ganho()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.situacao = 'ganho' and old.situacao is distinct from 'ganho' then
    insert into public.pedidos_kit (card_id, unidade_id, kwp)
    values (new.id, new.unidade_id, new.potencia_kwp)
    on conflict (card_id) do nothing;
  elsif old.situacao = 'ganho' and new.situacao <> 'ganho' then
    delete from public.pedidos_kit p
    where p.card_id = new.id and p.status = 'a_comprar'
      and not exists (select 1 from public.cotacoes c where c.pedido_id = p.id);
  end if;
  return new;
end $$;
create trigger trg_fila_compras after update of situacao on public.cards
  for each row execute function public.fila_compras_no_ganho();

-- vendas já fechadas antes desta versão também entram na fila
insert into public.pedidos_kit (card_id, unidade_id, kwp)
select id, unidade_id, potencia_kwp from public.cards where situacao = 'ganho'
on conflict (card_id) do nothing;

-- ---------- Pedido mudou: histórico, custo da obra e conta a pagar ----------
-- security definer: quem faz compras lança o custo e a conta mesmo sem ver o Financeiro.
create or replace function public.pedido_kit_mudou()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  rotulo text;
  cliente text;
  forn text;
begin
  new.atualizado_em := now();
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    new.status_em := now();
    rotulo := case new.status when 'a_comprar' then 'A comprar' when 'cotando' then 'Em cotação' when 'comprado' then 'Pedido feito'
      when 'faturado' then 'Faturado' when 'em_transito' then 'Em trânsito' when 'recebido' then 'Entregue' else 'Arquivado' end;
    insert into public.card_eventos (card_id, tipo, descricao)
    values (new.card_id, 'compra', case when new.status = 'recebido'
      then 'Kit entregue em ' || to_char(new.recebido_em, 'DD/MM/YYYY') || '. Pode agendar a instalação.'
      else 'Compra do kit: ' || rotulo end);
  end if;

  if new.status in ('comprado', 'faturado', 'em_transito', 'recebido') and new.valor is not null then
    select cl.nome into cliente from public.cards c join public.clientes cl on cl.id = c.cliente_id where c.id = new.card_id;
    select nome into forn from public.fornecedores where id = new.fornecedor_id;
    if new.custo_id is null then
      insert into public.custos_obra (card_id, categoria, descricao, fornecedor_id, valor, data)
      values (new.card_id, 'kit', 'Kit fotovoltaico' || coalesce(' — ' || forn, ''), new.fornecedor_id, new.valor, coalesce(new.pedido_em, current_date))
      returning id into new.custo_id;
    else
      update public.custos_obra set valor = new.valor, fornecedor_id = new.fornecedor_id,
        descricao = 'Kit fotovoltaico' || coalesce(' — ' || forn, '') where id = new.custo_id;
    end if;
    if new.vencimento is not null then
      if new.conta_id is null then
        insert into public.contas_pagar (descricao, categoria, fornecedor_id, unidade_id, valor, vencimento)
        values ('Kit — ' || coalesce(cliente, 'cliente'), 'fornecedores', new.fornecedor_id, new.unidade_id, new.valor, new.vencimento)
        returning id into new.conta_id;
      else
        update public.contas_pagar set valor = new.valor, vencimento = new.vencimento, fornecedor_id = new.fornecedor_id
        where id = new.conta_id and pago_em is null;
      end if;
    end if;
  end if;
  return new;
end $$;
create trigger trg_pedido_kit before insert or update on public.pedidos_kit
  for each row execute function public.pedido_kit_mudou();

create or replace function public.compra_material_mudou()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.card_id is not null then
    if new.custo_id is null then
      insert into public.custos_obra (card_id, categoria, descricao, fornecedor_id, valor, data)
      values (new.card_id, case new.categoria when 'ferramentas' then 'outros' when 'outros' then 'outros' else new.categoria end,
              new.descricao, new.fornecedor_id, new.valor, new.comprado_em)
      returning id into new.custo_id;
    else
      update public.custos_obra set valor = new.valor, descricao = new.descricao, fornecedor_id = new.fornecedor_id where id = new.custo_id;
    end if;
  end if;
  if new.vencimento is not null then
    if new.conta_id is null then
      insert into public.contas_pagar (descricao, categoria, fornecedor_id, unidade_id, valor, vencimento)
      values (new.descricao, 'fornecedores', new.fornecedor_id, new.unidade_id, new.valor, new.vencimento)
      returning id into new.conta_id;
    else
      update public.contas_pagar set valor = new.valor, vencimento = new.vencimento, descricao = new.descricao
      where id = new.conta_id and pago_em is null;
    end if;
  end if;
  return new;
end $$;
create trigger trg_compra_material before insert or update on public.compras_materiais
  for each row execute function public.compra_material_mudou();

-- Apagar uma compra de material tira o custo e a conta ainda não paga
create or replace function public.compra_material_apagada()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.custos_obra where id = old.custo_id;
  delete from public.contas_pagar where id = old.conta_id and pago_em is null;
  return old;
end $$;
create trigger trg_compra_material_apagada after delete on public.compras_materiais
  for each row execute function public.compra_material_apagada();

-- ---------- Situação do kit para quem vê o cliente (sem valores) ----------
create or replace function public.situacao_kits(p_cards uuid[])
returns table (card_id uuid, status text, previsao_entrega date, recebido_em date)
language sql stable security definer set search_path = public as $$
  select p.card_id, p.status, p.previsao_entrega, p.recebido_em
  from public.pedidos_kit p
  where p.card_id = any (p_cards) and auth.uid() is not null and public.pode_ver_card_id(p.card_id);
$$;
revoke execute on function public.situacao_kits(uuid[]) from public, anon;
grant execute on function public.situacao_kits(uuid[]) to authenticated;

-- ---------- Quadro de compras ao vivo ----------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'pedidos_kit') then
    alter publication supabase_realtime add table public.pedidos_kit;
  end if;
end $$;
