-- Leads automáticos (site, anúncios via Zapier/Make, formulários): um link com chave secreta.
-- Guardamos só o SHA-256 da chave; a chave aparece uma vez para o admin, na hora de gerar.
alter table public.cards add column if not exists origem_automatica boolean not null default false;

insert into public.config (chave, valor) values ('integracao_leads', '{}'::jsonb) on conflict (chave) do nothing;

create or replace function public.receber_lead(
  p_chave text, p_nome text, p_telefone text, p_email text default null,
  p_origem text default 'site', p_mensagem text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  cfg jsonb;
  v_cliente uuid; v_card uuid; v_etapa uuid; v_fone text;
begin
  select valor into cfg from public.config where chave = 'integracao_leads';
  if cfg is null or coalesce(cfg->>'chave_sha256', '') = ''
     or encode(sha256(convert_to(coalesce(p_chave, ''), 'UTF8')), 'hex') <> cfg->>'chave_sha256' then
    raise exception 'Chave inválida';
  end if;
  if coalesce(trim(p_nome), '') = '' or coalesce(trim(p_telefone), '') = '' then
    raise exception 'Nome e telefone são obrigatórios';
  end if;
  -- trava contra abuso: no máximo 60 leads automáticos por hora
  if (select count(*) from public.cards where origem_automatica and criado_em > now() - interval '1 hour') >= 60 then
    raise exception 'Limite de leads por hora atingido';
  end if;

  v_fone := regexp_replace(p_telefone, '\D', '', 'g');
  -- mesmo telefone com card aberto: não duplica, só registra o novo contato
  select c.id into v_card from public.cards c join public.clientes cl on cl.id = c.cliente_id
   where regexp_replace(coalesce(cl.telefone, ''), '\D', '', 'g') = v_fone and c.situacao = 'aberto'
   order by c.criado_em desc limit 1;
  if v_card is not null then
    insert into public.card_eventos (card_id, tipo, descricao)
    values (v_card, 'lead', 'Novo contato recebido (' || coalesce(p_origem, 'site') || ')' || coalesce(': ' || left(p_mensagem, 500), ''));
    return v_card;
  end if;

  insert into public.clientes (nome, telefone, email, criado_por)
  values (left(trim(p_nome), 200), left(trim(p_telefone), 40), nullif(left(trim(coalesce(p_email, '')), 200), ''), null)
  returning id into v_cliente;
  insert into public.cards (cliente_id, unidade_id, responsavel_id, origem, observacoes, origem_automatica)
  values (v_cliente, nullif(cfg->>'unidade_id', '')::uuid, nullif(cfg->>'responsavel_id', '')::uuid,
          case when p_origem in ('site','whatsapp','instagram','indicacao','anuncio','loja','prospeccao','outro') then p_origem else 'site' end,
          nullif(left(coalesce(p_mensagem, ''), 1000), ''), true)
  returning id into v_card;
  select id into v_etapa from public.etapas where funil_id = 'leads' order by ordem limit 1;
  insert into public.card_posicoes (card_id, funil_id, etapa_id) values (v_card, 'leads', v_etapa);
  return v_card;
end $$;


revoke execute on function public.receber_lead(text, text, text, text, text, text) from public;
grant execute on function public.receber_lead(text, text, text, text, text, text) to anon, authenticated;
