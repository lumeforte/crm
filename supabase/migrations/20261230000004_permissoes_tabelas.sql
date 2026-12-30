-- =====================================================================
-- Projetos novos do Supabase não dão acesso automático às tabelas pela API.
-- Usuários logados (authenticated) recebem o acesso às tabelas; quem decide
-- QUAIS LINHAS cada um vê/altera continuam sendo as regras (RLS) de cada tabela.
-- Visitantes sem login (anon) não recebem nada.
-- =====================================================================
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
