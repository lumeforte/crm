-- Assinatura eletrônica própria (sem serviço pago): o vendedor gera um link único, o cliente
-- lê o contrato, confirma nome e CPF/CNPJ e assina. Guardamos a prova: quem, quando, IP,
-- navegador e o código (SHA-256) do texto exato que foi assinado.
create table public.assinaturas (
  id            uuid primary key default gen_random_uuid(),
  contrato_id   uuid not null references public.contratos on delete cascade,
  token         text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),  -- 64 caracteres aleatórios
  texto_sha256  text not null,                      -- código do texto no momento do envio
  criado_por    uuid references public.perfis default auth.uid(),
  criado_em     timestamptz not null default now(),
  expira_em     timestamptz not null default now() + interval '15 days',
  cancelado_em  timestamptz,
  assinado_em   timestamptz,
  assinante_nome      text,
  assinante_documento text,
  assinante_ip        text,
  assinante_navegador text
);
create index assinaturas_contrato on public.assinaturas (contrato_id);
alter table public.assinaturas enable row level security;

-- equipe: vê e cria para contratos que pode ver; cancela link pendente
create policy ler on public.assinaturas for select to authenticated
  using (exists (select 1 from public.contratos c where c.id = contrato_id));
create policy criar on public.assinaturas for insert to authenticated
  with check (public.pode_editar() and exists (select 1 from public.contratos c where c.id = contrato_id and c.status in ('rascunho', 'enviado')));
create policy cancelar on public.assinaturas for update to authenticated
  using (public.pode_editar() and assinado_em is null and exists (select 1 from public.contratos c where c.id = contrato_id))
  with check (assinado_em is null);

-- Página pública: devolve só o que o cliente precisa ver, a partir do token.
create or replace function public.contrato_para_assinar(p_token text)
returns table (numero bigint, corpo text, dados jsonb, texto_sha256 text, situacao text, assinado_em timestamptz, assinante_nome text)
language sql stable security definer set search_path = public as $$
  select c.numero, m.corpo, c.dados, a.texto_sha256,
         case when a.assinado_em is not null then 'assinado'
              when a.cancelado_em is not null or c.status in ('cancelado', 'recusado') then 'cancelado'
              when c.status = 'assinado' then 'assinado_outro'
              when a.expira_em < now() then 'expirado'
              else 'pendente' end,
         a.assinado_em, a.assinante_nome
  from public.assinaturas a
  join public.contratos c on c.id = a.contrato_id
  join public.contrato_modelos m on m.id = c.modelo_id
  where a.token = p_token and length(p_token) = 64;
$$;

create or replace function public.assinar_contrato(p_token text, p_nome text, p_documento text, p_ip text, p_navegador text)
returns void language plpgsql security definer set search_path = public as $$
declare a public.assinaturas; c public.contratos; doc_contrato text;
begin
  select * into a from public.assinaturas where token = p_token and length(p_token) = 64 for update;
  if not found then raise exception 'Link inválido'; end if;
  if a.assinado_em is not null then raise exception 'Este contrato já foi assinado'; end if;
  if a.cancelado_em is not null or a.expira_em < now() then raise exception 'Link expirado ou cancelado'; end if;
  select * into c from public.contratos where id = a.contrato_id for update;
  if c.status not in ('rascunho', 'enviado') then raise exception 'Contrato indisponível para assinatura'; end if;
  if length(trim(coalesce(p_nome, ''))) < 5 then raise exception 'Informe o nome completo'; end if;

  -- o documento digitado precisa ser o do contrato
  doc_contrato := regexp_replace(coalesce(c.dados->'cliente'->>'documento', ''), '\D', '', 'g');
  if doc_contrato = '' or regexp_replace(coalesce(p_documento, ''), '\D', '', 'g') <> doc_contrato then
    raise exception 'O CPF/CNPJ não confere com o do contrato';
  end if;

  update public.assinaturas set assinado_em = now(), assinante_nome = trim(p_nome),
         assinante_documento = p_documento, assinante_ip = left(p_ip, 100), assinante_navegador = left(p_navegador, 300)
   where id = a.id;
  update public.contratos set status = 'assinado', assinado_em = now(), pdf_sha256 = a.texto_sha256 where id = c.id;
  insert into public.card_eventos (card_id, tipo, descricao)
  values (c.card_id, 'contrato', 'Contrato nº ' || c.numero || ' assinado eletronicamente por ' || trim(p_nome));
end $$;

revoke execute on function public.contrato_para_assinar(text) from public;
revoke execute on function public.assinar_contrato(text, text, text, text, text) from public;
grant execute on function public.contrato_para_assinar(text) to anon, authenticated;
grant execute on function public.assinar_contrato(text, text, text, text, text) to anon, authenticated;
