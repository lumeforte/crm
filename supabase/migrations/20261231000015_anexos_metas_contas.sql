-- Anexos, quadro ao vivo, contrato PJ, ranking por unidade, metas por mês e contas a pagar.

-- ================= Anexos do card (conta de luz, documentos, fotos do telhado...) =================
create table public.anexos (
  id         uuid primary key default gen_random_uuid(),
  card_id    uuid not null references public.cards on delete cascade,
  categoria  text not null default 'outro' check (categoria in ('conta_luz', 'documento', 'telhado', 'projeto', 'homologacao', 'instalacao', 'outro')),
  nome       text not null,
  caminho    text not null unique,      -- <card_id>/<arquivo> no bucket "anexos"
  tamanho    bigint,
  tipo_mime  text,
  criado_por uuid references public.perfis default auth.uid(),
  criado_em  timestamptz not null default now()
);
create index anexos_card on public.anexos (card_id);
alter table public.anexos enable row level security;
create policy ler on public.anexos for select to authenticated using (public.pode_ver_card_id(card_id));
create policy criar on public.anexos for insert to authenticated
  with check (public.pode_editar() and public.pode_ver_card_id(card_id) and caminho like card_id::text || '/%');
create policy excluir on public.anexos for delete to authenticated
  using (public.pode_ver_card_id(card_id) and (criado_por = auth.uid() or public.pode('cards.excluir')));
grant select, insert, delete on public.anexos to authenticated;

-- Arquivos no Storage: pasta = id do card; só quem vê o card lê/envia.
do $$
begin
  if to_regclass('storage.objects') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('anexos', 'anexos', false, 20971520,
            array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf'])
    on conflict (id) do nothing;

    execute $p$ create policy anexos_ler on storage.objects for select to authenticated
      using (bucket_id = 'anexos' and public.pode_ver_card_id(((storage.foldername(name))[1])::uuid)) $p$;
    execute $p$ create policy anexos_enviar on storage.objects for insert to authenticated
      with check (bucket_id = 'anexos' and public.pode_editar() and public.pode_ver_card_id(((storage.foldername(name))[1])::uuid)) $p$;
    execute $p$ create policy anexos_apagar on storage.objects for delete to authenticated
      using (bucket_id = 'anexos' and public.pode_ver_card_id(((storage.foldername(name))[1])::uuid)
             and (owner_id = auth.uid()::text or public.pode('cards.excluir'))) $p$;
  end if;
end $$;

-- ================= Quadro ao vivo (Supabase Realtime respeita a RLS) =================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.card_posicoes, public.cards;
  end if;
end $$;

-- ================= Cliente PJ / RG =================
alter table public.clientes
  add column if not exists rg text,
  add column if not exists representante_nome text,
  add column if not exists representante_cpf text;

-- Nova versão do modelo de contrato: a qualificação do contratante muda conforme PF/PJ.
-- Só se o modelo ativo ainda tiver a linha original (se alguém já editou, não mexe).
insert into public.contrato_modelos (nome, versao, corpo, ativo, criado_por)
select m.nome, (select max(x.versao) + 1 from public.contrato_modelos x where x.nome = m.nome),
       replace(m.corpo,
         '**CONTRATANTE:** {{cliente.nome}}, {{cliente.tipo_documento}} {{cliente.documento}}, residente/sediado em {{cliente.endereco}}.',
         '**CONTRATANTE:** {{cliente.qualificacao}}, residente/sediado em {{cliente.endereco}}.'),
       true, null
from public.contrato_modelos m
where m.ativo and m.corpo like '%**CONTRATANTE:** {{cliente.nome}}, {{cliente.tipo_documento}} {{cliente.documento}}, residente/sediado em {{cliente.endereco}}.%';
update public.contrato_modelos m set ativo = false
where m.ativo and exists (select 1 from public.contrato_modelos n where n.nome = m.nome and n.id <> m.id and n.ativo and n.corpo like '%{{cliente.qualificacao}}%');

-- ================= Metas por mês (geral ou por unidade) =================
create table public.metas_mes (
  id                   uuid primary key default gen_random_uuid(),
  mes                  text not null check (mes ~ '^\d{4}-\d{2}$'),
  unidade_id           uuid references public.unidades on delete cascade,  -- vazio = todas
  faturamento_unidade  numeric(14,2),
  faturamento_vendedor numeric(14,2)
);
create unique index metas_mes_unico on public.metas_mes (mes, unidade_id) nulls not distinct;
alter table public.metas_mes enable row level security;
create policy ler on public.metas_mes for select to authenticated using (true);
create policy gravar on public.metas_mes for all to authenticated
  using (public.pode('config.editar')) with check (public.pode('config.editar'));
grant select, insert, update, delete on public.metas_mes to authenticated;

-- Meta valendo no mês: da unidade > do mês > padrão das Configurações.
create or replace function public.meta_do_mes(p_mes text, p_unidade uuid default null)
returns table (faturamento_unidade numeric, faturamento_vendedor numeric)
language sql stable security definer set search_path = public as $$
  with padrao as (
    select (valor->>'faturamento_mensal_unidade')::numeric u, (valor->>'faturamento_mensal_vendedor')::numeric v
    from public.config where chave = 'metas'
  ),
  geral as (select * from public.metas_mes where mes = p_mes and unidade_id is null),
  da_unidade as (select * from public.metas_mes where mes = p_mes and unidade_id = p_unidade)
  select coalesce((select faturamento_unidade from da_unidade), (select faturamento_unidade from geral), (select u from padrao)),
         coalesce((select faturamento_vendedor from da_unidade), (select faturamento_vendedor from geral), (select v from padrao))
  where auth.uid() is not null;
$$;
revoke execute on function public.meta_do_mes(text, uuid) from public, anon;
grant execute on function public.meta_do_mes(text, uuid) to authenticated;

-- ================= Ranking por unidade =================
create or replace function public.ranking_unidades(p_inicio date, p_fim date)
returns table (unidade_id uuid, nome text, vendas int, total numeric, meta numeric, minha boolean)
language sql stable security definer set search_path = public as $$
  select u.id, u.nome, count(c.id)::int,
         case when public.pode('relatorios.ver') or u.id = (select unidade_id from public.perfis where id = auth.uid())
              then coalesce(sum(c.valor), 0) end,
         (select m.faturamento_unidade from public.meta_do_mes(to_char(p_inicio, 'YYYY-MM'), u.id) m),
         u.id = (select unidade_id from public.perfis where id = auth.uid())
  from public.unidades u
  left join public.cards c on c.unidade_id = u.id and c.situacao = 'ganho' and c.fechado_em between p_inicio and p_fim
  where auth.uid() is not null
  group by u.id, u.nome
  order by coalesce(sum(c.valor), 0) desc, count(c.id) desc, u.nome;
$$;
revoke execute on function public.ranking_unidades(date, date) from public, anon;
grant execute on function public.ranking_unidades(date, date) to authenticated;

-- ================= Contas a pagar e contas fixas =================
create table public.contas_fixas (
  id             uuid primary key default gen_random_uuid(),
  descricao      text not null,
  categoria      text not null default 'outros',
  fornecedor_id  uuid references public.fornecedores on delete set null,
  unidade_id     uuid references public.unidades on delete set null,
  valor          numeric(14,2) not null check (valor >= 0),
  dia_vencimento int not null check (dia_vencimento between 1 and 31),
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now()
);
create table public.contas_pagar (
  id            uuid primary key default gen_random_uuid(),
  descricao     text not null,
  categoria     text not null default 'outros',
  fornecedor_id uuid references public.fornecedores on delete set null,
  unidade_id    uuid references public.unidades on delete set null,
  valor         numeric(14,2) not null check (valor >= 0),
  vencimento    date not null,
  pago_em       date,
  fixa_id       uuid references public.contas_fixas on delete set null,
  mes_fixa      text,                    -- mês gerado a partir da conta fixa (não duplica)
  criado_por    uuid references public.perfis default auth.uid(),
  criado_em     timestamptz not null default now(),
  unique (fixa_id, mes_fixa)
);
create index contas_pagar_venc on public.contas_pagar (vencimento);
alter table public.contas_fixas enable row level security;
alter table public.contas_pagar enable row level security;
create policy tudo on public.contas_fixas for all to authenticated
  using (public.pode('financeiro.ver')) with check (public.pode('financeiro.ver') and public.pode_editar());
create policy tudo on public.contas_pagar for all to authenticated
  using (public.pode('financeiro.ver')) with check (public.pode('financeiro.ver') and public.pode_editar());
grant select, insert, update, delete on public.contas_fixas, public.contas_pagar to authenticated;

-- Lança as contas fixas do mês (pode chamar várias vezes: não duplica).
create or replace function public.gerar_contas_fixas(p_mes text)
returns int language plpgsql security invoker set search_path = public as $$
declare n int;
begin
  if not public.pode('financeiro.ver') then raise exception 'Sem permissão'; end if;
  insert into public.contas_pagar (descricao, categoria, fornecedor_id, unidade_id, valor, vencimento, fixa_id, mes_fixa)
  select f.descricao, f.categoria, f.fornecedor_id, f.unidade_id, f.valor,
         -- dia 31 em mês de 30 dias vira o último dia do mês
         least(to_date(p_mes || '-01', 'YYYY-MM-DD') + (f.dia_vencimento - 1),
               (to_date(p_mes || '-01', 'YYYY-MM-DD') + interval '1 month' - interval '1 day')::date),
         f.id, p_mes
  from public.contas_fixas f
  where f.ativo
  on conflict (fixa_id, mes_fixa) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.gerar_contas_fixas(text) from public, anon;
grant execute on function public.gerar_contas_fixas(text) to authenticated;
