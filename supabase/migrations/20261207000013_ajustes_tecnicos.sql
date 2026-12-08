-- Ajustes técnicos: índices e search_path fixo nas funções que faltavam.

-- 1. Índices duplicados (mesma coluna, criados duas vezes)
drop index if exists public.compras_tarefa_idx;     -- igual a compras_tarefa_id_idx
drop index if exists public.tarefas_projeto_idx;    -- igual a tarefas_projeto_id_idx

-- 2. Chaves estrangeiras sem índice: abrir uma tarefa/compra lê anexos e histórico por elas,
--    e apagar uma tarefa/compra/pessoa precisa achar as linhas ligadas.
create index if not exists anexos_tarefa_id_idx   on public.anexos (tarefa_id);
create index if not exists anexos_compra_id_idx   on public.anexos (compra_id);
create index if not exists anexos_autor_id_idx    on public.anexos (autor_id);
create index if not exists historico_compra_id_idx on public.historico (compra_id, created_at);

-- 3. search_path fixo: sem ele, uma função pode resolver nomes num esquema que não devia.
alter function public.compras_cancelada() set search_path = public;

do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'demo' and p.prokind = 'f'
  loop
    execute format('alter function %s set search_path = public, demo', f);
  end loop;
end $$;
