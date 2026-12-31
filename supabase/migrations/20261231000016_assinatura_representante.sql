-- Contrato de empresa: quem assina pode digitar o CNPJ da empresa OU o CPF do representante legal.
create or replace function public.assinar_contrato(p_token text, p_nome text, p_documento text, p_ip text, p_navegador text)
returns void language plpgsql security definer set search_path = public as $$
declare a public.assinaturas; c public.contratos; digitado text; aceitos text[];
begin
  select * into a from public.assinaturas where token = p_token and length(p_token) = 64 for update;
  if not found then raise exception 'Link inválido'; end if;
  if a.assinado_em is not null then raise exception 'Este contrato já foi assinado'; end if;
  if a.cancelado_em is not null or a.expira_em < now() then raise exception 'Link expirado ou cancelado'; end if;
  select * into c from public.contratos where id = a.contrato_id for update;
  if c.status not in ('rascunho', 'enviado') then raise exception 'Contrato indisponível para assinatura'; end if;
  if length(trim(coalesce(p_nome, ''))) < 5 then raise exception 'Informe o nome completo'; end if;

  aceitos := array_remove(array[
    nullif(regexp_replace(coalesce(c.dados->'cliente'->>'documento', ''), '\D', '', 'g'), ''),
    nullif(regexp_replace(coalesce(c.dados->'cliente'->>'representante_cpf', ''), '\D', '', 'g'), '')
  ], null);
  digitado := regexp_replace(coalesce(p_documento, ''), '\D', '', 'g');
  if cardinality(aceitos) = 0 or not (digitado = any(aceitos)) then
    raise exception 'O CPF/CNPJ não confere com o do contrato';
  end if;

  update public.assinaturas set assinado_em = now(), assinante_nome = trim(p_nome),
         assinante_documento = p_documento, assinante_ip = left(p_ip, 100), assinante_navegador = left(p_navegador, 300)
   where id = a.id;
  update public.contratos set status = 'assinado', assinado_em = now(), pdf_sha256 = a.texto_sha256 where id = c.id;
  insert into public.card_eventos (card_id, tipo, descricao)
  values (c.card_id, 'contrato', 'Contrato nº ' || c.numero || ' assinado eletronicamente por ' || trim(p_nome));
end $$;
