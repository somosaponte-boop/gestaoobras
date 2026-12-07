-- Pedido encerrado porque a tarefa foi cancelada: guarda a data, para o app mostrar
-- "Cancelado" em vez de "Recusado" (ninguém recusou; a tarefa deixou de existir).
alter table public.compras add column cancelada_em timestamptz;

-- Só o cancelamento da tarefa (app.cancelando, ligado em tarefas_depois) preenche a data;
-- em qualquer outra mudança ela fica como estava. Roda depois de compras_antes (ordem alfabética).
create function public.compras_cancelada() returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('app.cancelando', true), '') = '1' and new.status = 'recusada' then
    new.cancelada_em := coalesce(new.cancelada_em, now());
  elsif tg_op = 'INSERT' then
    new.cancelada_em := null;
  else
    new.cancelada_em := old.cancelada_em;
  end if;
  return new;
end $$;
create trigger compras_cancelada before insert or update on public.compras
  for each row execute function public.compras_cancelada();

-- Pedidos que já foram cancelados junto com a tarefa antes desta mudança
select set_config('app.sistema', '1', true);
select set_config('app.cancelando', '1', true);
update public.compras c set cancelada_em = h.created_at
  from (select compra_id, min(created_at) as created_at from public.historico
         where texto like 'Pedido cancelado junto com a tarefa%' group by compra_id) h
 where h.compra_id = c.id and c.status = 'recusada';
select set_config('app.cancelando', '', true);
select set_config('app.sistema', '', true);
