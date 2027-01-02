-- Formulário do site da Lume Forte: cria o lead direto no funil Leads (origem "site").
-- Pode ser chamado sem login (o site é público), por isso tem travas próprias:
-- campos limitados, telefone com 10–13 dígitos, no máximo 60 leads automáticos por hora
-- e no máximo 3 envios do mesmo telefone por hora.
create or replace function public.receber_lead_site(
  p_nome text, p_telefone text, p_cidade text default null, p_conta_luz numeric default null,
  p_tipo text default null, p_consentimento boolean default false, p_mensagem text default null
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  cfg jsonb;
  v_cliente uuid; v_card uuid; v_etapa uuid; v_fone text; v_obs text; v_conta numeric;
begin
  if coalesce(trim(p_nome), '') = '' or length(trim(p_nome)) < 2 then
    raise exception 'Informe seu nome';
  end if;
  v_fone := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  if length(v_fone) < 10 or length(v_fone) > 13 then
    raise exception 'Informe um WhatsApp válido com DDD';
  end if;
  if (select count(*) from public.cards where origem_automatica and criado_em > now() - interval '1 hour') >= 60 then
    raise exception 'Limite de leads por hora atingido';
  end if;
  if (select count(*) from public.card_eventos e join public.cards c on c.id = e.card_id
        join public.clientes cl on cl.id = c.cliente_id
       where e.tipo = 'lead' and e.criado_em > now() - interval '1 hour'
         and regexp_replace(coalesce(cl.telefone, ''), '\D', '', 'g') = v_fone) >= 3 then
    return true; -- já recebemos este contato várias vezes: não repete, mas não assusta o visitante
  end if;

  v_conta := case when p_conta_luz between 1 and 1000000 then round(p_conta_luz, 2) end;
  v_obs := concat_ws(' · ',
    'Formulário do site',
    case when p_tipo in ('residencial','comercial','rural','industrial') then 'Imóvel ' || p_tipo end,
    case when v_conta is not null then 'Conta de luz R$ ' || replace(to_char(v_conta, 'FM9999990.00'), '.', ',') end,
    nullif(left(trim(coalesce(p_cidade, '')), 80), ''),
    nullif(left(trim(coalesce(p_mensagem, '')), 500), ''));

  -- mesmo telefone com card aberto: não duplica, só registra o novo contato
  select c.id into v_card from public.cards c join public.clientes cl on cl.id = c.cliente_id
   where regexp_replace(coalesce(cl.telefone, ''), '\D', '', 'g') = v_fone and c.situacao = 'aberto'
   order by c.criado_em desc limit 1;
  if v_card is not null then
    insert into public.card_eventos (card_id, tipo, descricao) values (v_card, 'lead', 'Novo contato pelo site: ' || v_obs);
    return true;
  end if;

  select valor into cfg from public.config where chave = 'integracao_leads';
  insert into public.clientes (nome, telefone, cidade, uf, consentimento_marketing, criado_por)
  values (left(trim(p_nome), 200), left(trim(p_telefone), 40), nullif(left(trim(coalesce(p_cidade, '')), 80), ''),
          'GO', coalesce(p_consentimento, false), null)
  returning id into v_cliente;
  insert into public.cards (cliente_id, unidade_id, responsavel_id, origem, conta_luz, observacoes, origem_automatica)
  values (v_cliente, nullif(cfg->>'unidade_id', '')::uuid, nullif(cfg->>'responsavel_id', '')::uuid,
          'site', v_conta, v_obs, true)
  returning id into v_card;
  select id into v_etapa from public.etapas where funil_id = 'leads' order by ordem limit 1;
  insert into public.card_posicoes (card_id, funil_id, etapa_id) values (v_card, 'leads', v_etapa);
  insert into public.card_eventos (card_id, tipo, descricao) values (v_card, 'lead', 'Novo contato pelo site: ' || v_obs);
  return true;
end $$;

revoke execute on function public.receber_lead_site(text, text, text, numeric, text, boolean, text) from public;
grant execute on function public.receber_lead_site(text, text, text, numeric, text, boolean, text) to anon, authenticated;
