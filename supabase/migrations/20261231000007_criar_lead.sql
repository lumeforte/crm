-- Cria cliente + card + posição no funil numa ida só ao banco (e tudo ou nada).
create or replace function public.criar_lead(
  p_nome text, p_telefone text, p_funil text default 'leads', p_origem text default null, p_conta_luz numeric default null
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_cliente uuid;
  v_card uuid;
  v_etapa uuid;
begin
  if coalesce(trim(p_nome), '') = '' then raise exception 'Informe o nome do cliente'; end if;
  if coalesce(trim(p_telefone), '') = '' then raise exception 'Informe o telefone'; end if;
  if p_funil not in ('leads', 'vendas') then raise exception 'Funil inválido'; end if;

  insert into public.clientes (nome, telefone) values (trim(p_nome), trim(p_telefone)) returning id into v_cliente;
  insert into public.cards (cliente_id, unidade_id, origem, conta_luz)
  values (v_cliente, (select unidade_id from public.perfis where id = auth.uid()), p_origem, p_conta_luz)
  returning id into v_card;

  select id into v_etapa from public.etapas where funil_id = p_funil order by ordem limit 1;
  perform public.mover_card(v_card, v_etapa);
  return v_card;
end $$;

revoke execute on function public.criar_lead(text, text, text, text, numeric) from public, anon;
grant execute on function public.criar_lead(text, text, text, text, numeric) to authenticated;
