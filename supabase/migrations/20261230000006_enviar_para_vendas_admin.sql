-- Numa equipe pequena o administrador também vende: ele pode receber leads.
create or replace function public.enviar_para_vendas(
  p_card uuid, p_vendedor uuid, p_agendado_em timestamptz default null
) returns void
language plpgsql security invoker set search_path = public as $$
declare v_etapa uuid;
begin
  if not public.pode('lead.qualificar') then raise exception 'Sem permissão para enviar leads'; end if;
  if not exists (select 1 from public.perfis where id = p_vendedor and ativo and papel in ('vendedor', 'gestor', 'admin')) then
    raise exception 'Vendedor inválido';
  end if;

  update public.cards
     set responsavel_id = p_vendedor, sdr_id = coalesce(sdr_id, auth.uid()), agendado_em = p_agendado_em
   where id = p_card;
  if not found then raise exception 'Card não encontrado'; end if;

  select id into v_etapa from public.etapas where funil_id = 'vendas' order by ordem limit 1;
  insert into public.card_posicoes (card_id, funil_id, etapa_id) values (p_card, 'vendas', v_etapa)
  on conflict (card_id, funil_id) do nothing;

  update public.card_posicoes set etapa_id = (
      select id from public.etapas where funil_id = 'leads' and tipo = 'ganho' order by ordem limit 1)
   where card_id = p_card and funil_id = 'leads';
end $$;
