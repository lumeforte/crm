-- Ranking de vendedores no período. Todo mundo vê posição, nome e quantidade (motivação da equipe);
-- valores em R$ dos colegas só para quem pode ver relatórios. Cada um sempre vê o próprio valor.
create or replace function public.ranking_vendedores(p_inicio date, p_fim date)
returns table (perfil_id uuid, nome text, vendas int, total numeric, ultima_venda date, eu boolean)
language sql stable security definer set search_path = public as $$
  with quem as (
    select p.id, p.unidade_id from public.perfis p where p.id = auth.uid() and p.ativo
  ),
  equipe as (
    select p.id, p.nome from public.perfis p, quem
    where p.ativo and p.papel in ('vendedor', 'gestor', 'admin')
      and (public.pode('cards.ver_todas_unidades') or p.unidade_id is not distinct from quem.unidade_id)
  ),
  vendas as (
    select c.responsavel_id, count(*)::int n, sum(coalesce(c.valor, 0)) total
    from public.cards c
    where c.situacao = 'ganho' and c.fechado_em between p_inicio and p_fim
    group by c.responsavel_id
  ),
  ultimas as (
    select c.responsavel_id, max(c.fechado_em) d from public.cards c where c.situacao = 'ganho' group by c.responsavel_id
  )
  select e.id, e.nome, coalesce(v.n, 0),
         case when public.pode('relatorios.ver') or e.id = auth.uid() then coalesce(v.total, 0) end,
         u.d, e.id = auth.uid()
  from equipe e
  left join vendas v on v.responsavel_id = e.id
  left join ultimas u on u.responsavel_id = e.id
  where exists (select 1 from quem)
  order by coalesce(v.total, 0) desc, coalesce(v.n, 0) desc, e.nome;
$$;

revoke execute on function public.ranking_vendedores(date, date) from public, anon;
grant execute on function public.ranking_vendedores(date, date) to authenticated;
