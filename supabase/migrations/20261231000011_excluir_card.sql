-- Excluir card (quem tem 'cards.excluir'): leva propostas, tarefas, histórico e contratos NÃO assinados.
-- Contrato assinado nunca é apagado: nesse caso o card não pode ser excluído (perca-o ou arquive).
create or replace function public.excluir_card(p_card uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_cliente uuid;
begin
  if not public.pode('cards.excluir') then raise exception 'Sem permissão para excluir'; end if;
  if exists (select 1 from public.contratos where card_id = p_card and status = 'assinado') then
    raise exception 'Este cliente tem contrato assinado e não pode ser excluído';
  end if;
  select cliente_id into v_cliente from public.cards where id = p_card;
  if not found then raise exception 'Card não encontrado'; end if;

  delete from public.contratos where card_id = p_card;
  delete from public.cards where id = p_card;
  -- o cliente só sai se não tiver outro card
  delete from public.clientes c where c.id = v_cliente and not exists (select 1 from public.cards where cliente_id = c.id);
end $$;
revoke execute on function public.excluir_card(uuid) from public, anon;
grant execute on function public.excluir_card(uuid) to authenticated;
