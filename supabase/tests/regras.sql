-- Teste das regras de negócio. Tudo dentro de uma transação desfeita no final.
begin;
create temp table r (n serial, passo text, resultado text);
grant all on r to authenticated; grant all on sequence r_n_seq to authenticated;

insert into auth.users (id, email, aud, role) values
 ('00000000-0000-0000-0000-0000000000a1','g@teste','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000a2','f@teste','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000a3','s@teste','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000a4','p@teste','authenticated','authenticated');
insert into public.pessoas (id, user_id, nome, papeis, especialidade) values
 ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a1','Gestor','{gestao}',null),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-0000000000a2','Financeiro','{financeiro}',null),
 ('00000000-0000-0000-0000-0000000000b3','00000000-0000-0000-0000-0000000000a3','Secretaria','{secretaria}',null),
 ('00000000-0000-0000-0000-0000000000b4','00000000-0000-0000-0000-0000000000a4','Carlos','{profissional}','eletrica');

create function pg_temp.como(u text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $$;
create function pg_temp.tenta(passo text, cmd text) returns void language plpgsql as $$
begin execute cmd; insert into r(passo, resultado) values (passo, 'OK');
exception when others then insert into r(passo, resultado) values (passo, 'ERRO: ' || sqlerrm); end $$;

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select pg_temp.tenta('1 Gestão escala Carlos: Ponte BV manhã',
 $q$insert into tarefas (id, espaco_id, especialidade, titulo, pessoa_id, data, periodo) values ('00000000-0000-0000-0000-0000000000c1','pbv','eletrica','T1','00000000-0000-0000-0000-0000000000b4','2027-01-12','manha')$q$);
select pg_temp.tenta('2 Mesma rua (Pátio) à tarde: deve passar',
 $q$insert into tarefas (espaco_id, especialidade, titulo, pessoa_id, data, periodo) values ('pat','eletrica','T2','00000000-0000-0000-0000-0000000000b4','2027-01-12','tarde')$q$);
select pg_temp.tenta('3 Outra rua (Ponte RA) à noite: deve BLOQUEAR',
 $q$insert into tarefas (espaco_id, especialidade, titulo, pessoa_id, data, periodo) values ('pra','eletrica','T3','00000000-0000-0000-0000-0000000000b4','2027-01-12','noite')$q$);
select pg_temp.tenta('4 Mesma rua, mesmo horário (Portal BV 09-10h): deve BLOQUEAR',
 $q$insert into tarefas (espaco_id, especialidade, titulo, pessoa_id, data, periodo, hora_inicio, hora_fim) values ('tbv','eletrica','T4','00000000-0000-0000-0000-0000000000b4','2027-01-12','horario','09:00','10:00')$q$);
select pg_temp.tenta('5 Outra rua com exceção justificada: deve passar',
 $q$insert into tarefas (espaco_id, especialidade, titulo, pessoa_id, data, periodo, excecao_justificativa) values ('pra','eletrica','T5','00000000-0000-0000-0000-0000000000b4','2027-01-12','noite','Emergência')$q$);

select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select pg_temp.tenta('6 Profissional pede material de R$ 6.000',
 $q$insert into compras (id, tarefa_id, itens, valor_estimado) values ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000c1','Quadro elétrico',6000)$q$);
insert into r(passo,resultado) select '  status da T1', status from tarefas where id='00000000-0000-0000-0000-0000000000c1';
select pg_temp.tenta('7 Profissional tenta mudar o título: deve BLOQUEAR',
 $q$update tarefas set titulo='X' where id='00000000-0000-0000-0000-0000000000c1'$q$);
insert into r(passo,resultado) select '  profissional vê quantas tarefas', count(*)::text from tarefas;

select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select pg_temp.tenta('8 Financeiro aprova (valor acima do limite)',
 $q$update compras set status='aprovada', valor=6200 where id='00000000-0000-0000-0000-0000000000d1'$q$);
insert into r(passo,resultado) select '  status do pedido', status || ' / via_conselho=' || via_conselho from compras where id='00000000-0000-0000-0000-0000000000d1';
select pg_temp.tenta('9 Financeiro tenta decidir pelo conselho: deve BLOQUEAR',
 $q$update compras set status='aprovada', data_reuniao='2027-01-10' where id='00000000-0000-0000-0000-0000000000d1'$q$);

select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select pg_temp.tenta('10 Secretaria registra aprovação do conselho',
 $q$update compras set status='aprovada', data_reuniao='2027-01-10', ata='Unanimidade' where id='00000000-0000-0000-0000-0000000000d1'$q$);

select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select pg_temp.tenta('11 Financeiro registra compra com previsão',
 $q$update compras set status='comprada', fornecedor='Loja', previsao='2027-01-11' where id='00000000-0000-0000-0000-0000000000d1'$q$);

select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select pg_temp.tenta('12 Profissional registra chegada',
 $q$update compras set status='recebida', local_guarda='Almoxarifado · Portal BV' where id='00000000-0000-0000-0000-0000000000d1'$q$);
insert into r(passo,resultado) select '  status da T1 após chegada', status from tarefas where id='00000000-0000-0000-0000-0000000000c1';
select pg_temp.tenta('13 Profissional inicia a tarefa',
 $q$update tarefas set status='em_execucao' where id='00000000-0000-0000-0000-0000000000c1'$q$);
select pg_temp.tenta('14 Profissional conclui',
 $q$update tarefas set status='concluida' where id='00000000-0000-0000-0000-0000000000c1'$q$);
insert into r(passo,resultado) select '  pedido após concluir', status from compras where id='00000000-0000-0000-0000-0000000000d1';

reset role;
insert into r(passo,resultado) select '  avisos: ' || p.nome, count(n.id)::text from pessoas p left join notificacoes n on n.pessoa_id=p.id where p.nome in ('Gestor','Financeiro','Secretaria','Carlos') group by p.nome;
insert into r(passo,resultado) select '  histórico T1', string_agg(texto, ' | ' order by id) from historico where tarefa_id='00000000-0000-0000-0000-0000000000c1';
select passo, resultado from r order by n;
rollback;
