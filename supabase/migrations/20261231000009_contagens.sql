-- Barra "Registrar hoje": contadores de atividade do dia (com + e −), como no CRM antigo.
-- Ligações e propostas também contam sozinhas a partir de atividades/propostas do CRM.
create table public.contagens (
  id        uuid primary key default gen_random_uuid(),
  autor_id  uuid not null references public.perfis on delete cascade default auth.uid(),
  tipo      text not null check (tipo in ('ligacao', 'proposta', 'visita', 'followup', 'prospeccao')),
  criado_em timestamptz not null default now()
);
create index contagens_autor_dia on public.contagens (autor_id, criado_em desc);
alter table public.contagens enable row level security;

-- cada um registra e desfaz o próprio; gestão vê a equipe
create policy ler on public.contagens for select to authenticated
  using (autor_id = (select auth.uid()) or public.pode('relatorios.ver'));
create policy criar on public.contagens for insert to authenticated
  with check (autor_id = (select auth.uid()) and public.pode_editar());
create policy excluir on public.contagens for delete to authenticated
  using (autor_id = (select auth.uid()) and criado_em > now() - interval '1 day');

-- metas diárias novas (mantém as que já existem)
update public.config set valor = valor || '{"visitas_dia": 2, "followups_dia": 10, "prospeccoes_dia": 10}'::jsonb
 where chave = 'metas' and not (valor ? 'visitas_dia');
