-- Metas e premissas do cálculo solar: todos os usuários logados leem
-- (a proposta do vendedor usa as premissas); só quem configura altera.
drop policy admin on public.config;
create policy ler     on public.config for select to authenticated using (true);
create policy criar   on public.config for insert to authenticated with check ((select public.pode('config.editar')));
create policy editar  on public.config for update to authenticated using ((select public.pode('config.editar')));
create policy excluir on public.config for delete to authenticated using ((select public.pode('config.editar')));
