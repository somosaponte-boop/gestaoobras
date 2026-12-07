-- Parte técnica: resumo dos projetos calculado no banco e registro de erros do app.

-- 1. Resumo dos projetos --------------------------------------------------------
-- O app passou a carregar só as tarefas abertas e as recentes; o andamento e o gasto
-- de cada projeto (de todo o período) vêm daqui. security_invoker: cada um só soma o que pode ver.
create view public.resumo_projetos with (security_invoker = true) as
select p.id as projeto_id,
       (select count(*) from public.tarefas t where t.projeto_id = p.id)::int as total,
       (select count(*) from public.tarefas t where t.projeto_id = p.id and t.status = 'concluida')::int as feitas,
       coalesce((select sum(coalesce(c.valor, c.valor_estimado, 0)) from public.compras c join public.tarefas t on t.id = c.tarefa_id
                  where t.projeto_id = p.id and c.status in ('comprada', 'recebida', 'entregue')), 0)
     + coalesce((select sum(coalesce(t.valor_servico, 0)) from public.tarefas t
                  where t.projeto_id = p.id and t.servico_pago_em is not null), 0) as gasto
from public.projetos p;
grant select on public.resumo_projetos to authenticated;

-- Índices para as consultas por período e por projeto
create index if not exists tarefas_concluida_em_idx on public.tarefas (concluida_em);
create index if not exists tarefas_projeto_idx on public.tarefas (projeto_id);
create index if not exists compras_tarefa_idx on public.compras (tarefa_id);
create index if not exists compras_updated_idx on public.compras (updated_at);

-- 2. Erros do app ---------------------------------------------------------------
create table public.erros_app (
  id         bigint generated always as identity primary key,
  primeiro   timestamptz not null default now(),
  ultimo     timestamptz not null default now(),
  vezes      int not null default 1,
  pessoa_id  uuid references public.pessoas (id) on delete set null,
  mensagem   text not null,
  pilha      text,
  rota       text,
  agente     text,
  versao     text
);
create index erros_app_ultimo_idx on public.erros_app (ultimo desc);
alter table public.erros_app enable row level security;
create policy erros_ver on public.erros_app for select to authenticated using (public.tem_papel('gestao'));
create policy erros_apagar on public.erros_app for delete to authenticated using (public.tem_papel('gestao'));
grant select, delete on public.erros_app to authenticated;

-- Registra um erro: o mesmo erro da mesma pessoa em 24h só soma 1; no máximo 30 registros por pessoa por hora.
create function public.registrar_erro(p_mensagem text, p_pilha text default null, p_rota text default null,
                                      p_agente text default null, p_versao text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_pessoa uuid := public.minha_pessoa();
  v_msg text := left(coalesce(nullif(trim(p_mensagem), ''), 'Erro sem mensagem'), 500);
begin
  if auth.uid() is null then return; end if;
  update public.erros_app set vezes = vezes + 1, ultimo = now(), pilha = coalesce(left(p_pilha, 4000), pilha),
         rota = coalesce(left(p_rota, 200), rota), versao = coalesce(left(p_versao, 40), versao)
   where pessoa_id is not distinct from v_pessoa and mensagem = v_msg and ultimo > now() - interval '24 hours';
  if found then return; end if;
  if (select count(*) from public.erros_app where pessoa_id is not distinct from v_pessoa and primeiro > now() - interval '1 hour') >= 30 then
    return;
  end if;
  insert into public.erros_app (pessoa_id, mensagem, pilha, rota, agente, versao)
  values (v_pessoa, v_msg, left(p_pilha, 4000), left(p_rota, 200), left(p_agente, 300), left(p_versao, 40));
end $$;
revoke all on function public.registrar_erro(text, text, text, text, text) from public, anon;
grant execute on function public.registrar_erro(text, text, text, text, text) to authenticated;

-- Limpeza: erros com mais de 30 dias
select cron.schedule('limpar-erros', '30 9 * * *', $$delete from public.erros_app where ultimo < now() - interval '30 days'$$);
