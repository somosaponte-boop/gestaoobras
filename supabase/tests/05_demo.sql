-- Demonstração: só funciona ligada, monta os dados, ninguém de fora dispara, e o encerramento devolve tudo.

select pg_temp.barra('Desligada, a demonstração não monta', 'select public.demo_popular()', 'desligada');

-- Uma pessoa real com o nome de uma persona, para ver o cadastro ser guardado e devolvido
insert into public.pessoas (id, nome, papeis, especialidade, vinculo, ativo)
  select '00000000-0000-0000-0000-0000000000e1', 'Wanderley', '{profissional}', 'outros', 'interno', false
  where not exists (select 1 from public.pessoas where nome = 'Wanderley');
update public.pessoas set papeis = '{profissional}', ativo = false where nome = 'Wanderley' and not demo;
create temp table _antes as select id, papeis, ativo from public.pessoas where nome = 'Wanderley' and not demo;

update public.config set modo_demo = true where id = 1;
select pg_temp.passa('Monta a demonstração', 'select public.demo_popular()');
select pg_temp.passa('Monta de novo (restaurar) sem erro', 'select public.demo_popular()');

select pg_temp.ok('17 pessoas com perfil', (select count(*) from public.pessoas where perfil_demo is not null) = 17,
  (select count(*)::text from public.pessoas where perfil_demo is not null));
select pg_temp.ok('Tarefas de todos os estados',
  (select count(distinct status) from public.tarefas) = 5 and (select count(*) from public.tarefas) > 60,
  (select string_agg(status || '=' || n, ' ') from (select status, count(*) n from public.tarefas group by 1) x));
select pg_temp.ok('Pedidos em todas as etapas', (select count(distinct status) from public.compras) = 7,
  (select string_agg(distinct status, ',') from public.compras));
select pg_temp.ok('Tem cancelada, a pagar, a conferir e conflito',
  exists (select 1 from public.tarefas where cancelada_em is not null)
  and exists (select 1 from public.tarefas where valor_servico is not null and servico_pago_em is null and cancelada_em is null and status = 'concluida')
  and exists (select 1 from public.tarefas where exige_conferencia and conferida_em is null and status = 'concluida')
  and exists (select 1 from public.tarefas t join public.tarefas u on u.pessoa_id = t.pessoa_id and u.data = t.data and u.id <> t.id and u.espaco_id <> t.espaco_id));
select pg_temp.ok('Projetos, planos, avisos e histórico',
  (select count(*) from public.projetos) = 4 and (select count(*) from public.planos_manutencao) = 5
  and (select count(*) from public.notificacoes where not lida) > 10 and (select count(*) from public.historico) > 150);
select pg_temp.igual('Resumo do projeto Kids', (select total || '/' || feitas from public.resumo_projetos r join public.projetos p on p.id = r.projeto_id where p.nome = 'Reforma da sala Kids'), '5/1');
select pg_temp.igual('Gatilhos religados', (select count(*)::text from pg_trigger where tgrelid = 'public.tarefas'::regclass and not tgisinternal and tgenabled = 'D'), '0');

-- Ninguém do app dispara o gerador; restaurar só a Gestão
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select pg_temp.barra('Usuário não chama o gerador direto', 'select public.demo_popular()', 'permission');
select pg_temp.barra('Usuário não encerra a demonstração', 'select public.demo_encerrar()', 'permission');
select pg_temp.barra('Profissional não restaura', 'select public.demo_restaurar()', 'Gestão');
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select pg_temp.passa('Gestão restaura', 'select public.demo_restaurar()');
select pg_temp.admin();

-- Encerrar devolve tudo
select pg_temp.passa('Encerra a demonstração', 'select public.demo_encerrar()');
select pg_temp.ok('Sem dados nem pessoas fictícias',
  not exists (select 1 from public.tarefas) and not exists (select 1 from public.compras) and not exists (select 1 from public.pessoas where demo)
  and not exists (select 1 from public.pessoas where perfil_demo is not null));
select pg_temp.ok('Cadastro real devolvido',
  (select bool_and(p.papeis = a.papeis and p.ativo = a.ativo) from _antes a join public.pessoas p using (id)));
select pg_temp.igual('Modo desligado', (select modo_demo::text from public.config where id = 1), 'false');
