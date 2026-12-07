-- Parte técnica: proteção de todas as tabelas, resumo dos projetos e registro de erros.

-- Toda tabela do app precisa ter regras de acesso ligadas
select pg_temp.igual('Todas as tabelas públicas têm RLS',
  (select coalesce(string_agg(tablename, ', '), 'nenhuma') from pg_tables where schemaname = 'public' and not rowsecurity), 'nenhuma');

-- Resumo dos projetos ------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into public.projetos (id, nome, espaco_id, orcamento) values ('00000000-0000-0000-0000-0000000000f1', 'Reforma (teste)', 'pbv', 10000);
insert into public.tarefas (id, espaco_id, especialidade, titulo, projeto_id, valor_servico) values
  ('00000000-0000-0000-0000-0000000000c1', 'pbv', 'eletrica', 'P1', '00000000-0000-0000-0000-0000000000f1', 300),
  ('00000000-0000-0000-0000-0000000000c2', 'pbv', 'eletrica', 'P2', '00000000-0000-0000-0000-0000000000f1', null);
select pg_temp.admin();
select set_config('app.sistema', '1', true);
insert into public.compras (id, tarefa_id, itens, valor_estimado) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'Cabo', 100),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1', 'Fita', 50),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000c2', 'Tinta', 200);
select set_config('app.sistema', '', true);
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
update public.compras set status = 'aprovada', valor = 120 where id in ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d3');
update public.compras set status = 'comprada', previsao = current_date + 2 where id in ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d3');
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
update public.compras set status = 'recebida', local_guarda = 'Portal BV' where id = '00000000-0000-0000-0000-0000000000d3';
update public.tarefas set status = 'concluida' where id in ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c2');
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select public.pagar_servico('00000000-0000-0000-0000-0000000000c1');
select pg_temp.admin();
select pg_temp.igual('(preparo) compras e serviço pago',
  (select string_agg(status, ',' order by id) from public.compras where id::text like '00000000-0000-0000-0000-0000000000d%')
  || ' ' || (select (servico_pago_em is not null)::text from public.tarefas where id = '00000000-0000-0000-0000-0000000000c1'), 'comprada,solicitada,entregue true');
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select pg_temp.igual('Resumo do projeto soma tarefas, concluídas e gasto (material comprado + serviço pago; pedido em aberto não conta)',
  (select total || ' ' || feitas || ' ' || gasto::numeric(12,2) from public.resumo_projetos where projeto_id = '00000000-0000-0000-0000-0000000000f1'), '2 2 540.00');

-- Erros do app --------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select public.registrar_erro('TypeError: x is undefined', 'at A', '/app', 'teste', 'v1');
select public.registrar_erro('TypeError: x is undefined', 'at A', '/app', 'teste', 'v1');
select public.registrar_erro('Outro erro', null, '/app');
select pg_temp.igual('Profissional não lê os erros', (select count(*)::text from public.erros_app), '0');
select pg_temp.barra('Profissional não grava erro direto na tabela',
  $q$insert into public.erros_app (mensagem) values ('falso')$q$);
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select pg_temp.igual('Erro repetido vira um registro com contagem',
  (select string_agg(mensagem || '×' || vezes, ' | ' order by mensagem) from public.erros_app where pessoa_id = '00000000-0000-0000-0000-0000000000b4'),
  'Outro erro×1 | TypeError: x is undefined×2');
select pg_temp.admin();
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select public.registrar_erro(repeat('a', 2000));
select public.registrar_erro('e' || g) from generate_series(1, 40) g;
select pg_temp.admin();
select pg_temp.igual('Limite de 30 registros por pessoa por hora',
  (select count(*)::text from public.erros_app where pessoa_id = '00000000-0000-0000-0000-0000000000b4'), '30');
select pg_temp.ok('Mensagem guardada tem no máximo 500 caracteres',
  (select max(length(mensagem)) <= 500 from public.erros_app));
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
delete from public.erros_app;
select pg_temp.admin();
select pg_temp.igual('Gestão apaga os erros resolvidos', (select count(*)::text from public.erros_app where pessoa_id = '00000000-0000-0000-0000-0000000000b4'), '0');
