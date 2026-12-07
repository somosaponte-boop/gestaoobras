-- Fluxo principal: agenda sem conflito, pedido de material até a chegada e conclusão.
-- T1 = c1 (Carlos, Ponte BV, manhã, daqui a 40 dias) · pedido d1

select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select pg_temp.passa('Gestão escala Carlos na Ponte BV de manhã',
  $q$insert into tarefas (id, espaco_id, especialidade, titulo, pessoa_id, data, periodo)
     values ('00000000-0000-0000-0000-0000000000c1','pbv','eletrica','T1','00000000-0000-0000-0000-0000000000b4',current_date + 40,'manha')$q$);
select pg_temp.passa('Mesma rua (Pátio) à tarde é permitido',
  $q$insert into tarefas (espaco_id, especialidade, titulo, pessoa_id, data, periodo)
     values ('pat','eletrica','T2','00000000-0000-0000-0000-0000000000b4',current_date + 40,'tarde')$q$);
select pg_temp.barra('Outra rua (Ponte RA) no mesmo dia é barrado',
  $q$insert into tarefas (espaco_id, especialidade, titulo, pessoa_id, data, periodo)
     values ('pra','eletrica','T3','00000000-0000-0000-0000-0000000000b4',current_date + 40,'noite')$q$, 'conflito');
select pg_temp.barra('Mesma rua no mesmo horário é barrado',
  $q$insert into tarefas (espaco_id, especialidade, titulo, pessoa_id, data, periodo, hora_inicio, hora_fim)
     values ('tbv','eletrica','T4','00000000-0000-0000-0000-0000000000b4',current_date + 40,'horario','09:00','10:00')$q$, 'conflito');
select pg_temp.passa('Outra rua com exceção justificada passa',
  $q$insert into tarefas (espaco_id, especialidade, titulo, pessoa_id, data, periodo, excecao_justificativa)
     values ('pra','eletrica','T5','00000000-0000-0000-0000-0000000000b4',current_date + 40,'noite','Emergência')$q$);
select pg_temp.admin();
select pg_temp.igual('Tarefa com pessoa e data fica Agendada', (select status from tarefas where id = '00000000-0000-0000-0000-0000000000c1'), 'agendada');

select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select pg_temp.passa('Profissional pede material de R$ 6.000',
  $q$insert into compras (id, tarefa_id, itens, valor_estimado) values ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000c1','Quadro elétrico',6000)$q$);
select pg_temp.barra('Profissional não muda o título da tarefa',
  $q$update tarefas set titulo = 'Outro' where id = '00000000-0000-0000-0000-0000000000c1'$q$);
select pg_temp.admin();
select pg_temp.igual('Tarefa passa a aguardar material', (select status from tarefas where id = '00000000-0000-0000-0000-0000000000c1'), 'aguardando_material');

select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select pg_temp.passa('Financeiro aprova acima do limite',
  $q$update compras set status = 'aprovada', valor = 6200 where id = '00000000-0000-0000-0000-0000000000d1'$q$);
select pg_temp.admin();
select pg_temp.igual('Acima do limite vai para o conselho', (select status || ' via_conselho=' || via_conselho from compras where id = '00000000-0000-0000-0000-0000000000d1'), 'conselho via_conselho=true');

select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select pg_temp.barra('Financeiro não decide pelo conselho',
  $q$update compras set status = 'aprovada', data_reuniao = current_date where id = '00000000-0000-0000-0000-0000000000d1'$q$);

select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select pg_temp.passa('Secretaria registra a aprovação do conselho',
  $q$update compras set status = 'aprovada', data_reuniao = current_date, ata = 'Unanimidade' where id = '00000000-0000-0000-0000-0000000000d1'$q$);

select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select pg_temp.passa('Financeiro registra a compra com previsão',
  $q$update compras set status = 'comprada', fornecedor = 'Loja', previsao = current_date + 5 where id = '00000000-0000-0000-0000-0000000000d1'$q$);

select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select pg_temp.passa('Profissional registra a chegada',
  $q$update compras set status = 'recebida', local_guarda = 'Almoxarifado · Portal BV' where id = '00000000-0000-0000-0000-0000000000d1'$q$);
select pg_temp.admin();
select pg_temp.igual('Com o material, a tarefa volta a Agendada', (select status from tarefas where id = '00000000-0000-0000-0000-0000000000c1'), 'agendada');

select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select pg_temp.passa('Profissional inicia', $q$update tarefas set status = 'em_execucao' where id = '00000000-0000-0000-0000-0000000000c1'$q$);
select pg_temp.passa('Profissional conclui', $q$update tarefas set status = 'concluida' where id = '00000000-0000-0000-0000-0000000000c1'$q$);
select pg_temp.admin();
select pg_temp.igual('Concluir entrega o material', (select status from compras where id = '00000000-0000-0000-0000-0000000000d1'), 'entregue');
select pg_temp.ok('Concluída tem data de conclusão', (select concluida_em is not null from tarefas where id = '00000000-0000-0000-0000-0000000000c1'));
select pg_temp.ok('Histórico registra os passos', (select count(*) >= 5 from historico where tarefa_id = '00000000-0000-0000-0000-0000000000c1'));
select pg_temp.ok('Gestão recebe avisos', (select count(*) > 0 from notificacoes where pessoa_id = '00000000-0000-0000-0000-0000000000b1'));
select pg_temp.ok('Financeiro recebe avisos', (select count(*) > 0 from notificacoes where pessoa_id = '00000000-0000-0000-0000-0000000000b2'));
select pg_temp.ok('Secretaria é avisada do conselho', (select count(*) > 0 from notificacoes where pessoa_id = '00000000-0000-0000-0000-0000000000b3'));
