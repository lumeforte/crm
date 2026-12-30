-- Conflito de agenda: outros compromissos do mesmo responsável a menos de 1h do horário.
-- SECURITY DEFINER porque um SDR pode marcar visita para um vendedor cujos cards ele não vê;
-- devolve só o nome do cliente e o horário (nada além disso).
create or replace function public.conflitos_agenda(p_responsavel uuid, p_quando timestamptz, p_card uuid default null)
returns table (cliente text, agendado_em timestamptz)
language sql stable security definer set search_path = public as $$
  select cl.nome, c.agendado_em
  from public.cards c join public.clientes cl on cl.id = c.cliente_id
  where auth.uid() is not null
    and c.responsavel_id = p_responsavel
    and c.agendado_em between p_quando - interval '59 minutes' and p_quando + interval '59 minutes'
    and c.id is distinct from p_card
    and c.situacao = 'aberto'
  order by c.agendado_em
  limit 5;
$$;
revoke execute on function public.conflitos_agenda(uuid, timestamptz, uuid) from public, anon;
grant execute on function public.conflitos_agenda(uuid, timestamptz, uuid) to authenticated;
