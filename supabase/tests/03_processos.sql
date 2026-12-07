-- Processos: ajudantes, vários dias, "não consegui", conferência, pagamento de mão de obra e preventivas.
-- T1 = c1 (Carlos + Ajudante, Pátio, 3 dias a partir de daqui a 30 dias)

-- E. Equipe e vários dias -----------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into public.tarefas (id, espaco_id, especialidade, titulo, pessoa_id, equipe, data, data_fim, periodo)
  values ('00000000-0000-0000-0000-0000000000c1', 'pat', 'eletrica', 'T1', '00000000-0000-0000-0000-0000000000b4',
          array['00000000-0000-0000-0000-0000000000b5', '00000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-0000000000b5']::uuid[],
          current_date + 30, current_date + 32, 'manha');
select pg_temp.admin();
select pg_temp.ok('Equipe tira repetidos e o responsável',
  (select equipe = array['00000000-0000-0000-0000-0000000000b5']::uuid[] from public.tarefas where id = '00000000-0000-0000-0000-0000000000c1'));
select pg_temp.ok('Ajudante é avisado',
  exists (select 1 from public.notificacoes where pessoa_id = '00000000-0000-0000-0000-0000000000b5' and texto like 'Você foi escalado para ajudar%'));

select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select pg_temp.barra('Ajudante não pode estar em outra rua no 2º dia da tarefa',
  $q$insert into public.tarefas (espaco_id, especialidade, titulo, pessoa_id, equipe, data, periodo)
     values ('pra', 'civil', 'T2', '00000000-0000-0000-0000-0000000000b6', array['00000000-0000-0000-0000-0000000000b5']::uuid[], current_date + 31, 'tarde')$q$, 'conflito');
select pg_temp.passa('No dia seguinte ao fim, pode',
  $q$insert into public.tarefas (id, espaco_id, especialidade, titulo, pessoa_id, equipe, data, periodo)
     values ('00000000-0000-0000-0000-0000000000c2', 'pra', 'civil', 'T2', '00000000-0000-0000-0000-0000000000b6', array['00000000-0000-0000-0000-0000000000b5']::uuid[], current_date + 33, 'tarde')$q$);
select pg_temp.barra('Data final antes da inicial é barrada',
  $q$update public.tarefas set data_fim = current_date + 29 where id = '00000000-0000-0000-0000-0000000000c1'$q$);
select pg_temp.barra('Tarefa com mais de 60 dias é barrada',
  $q$update public.tarefas set data_fim = current_date + 100 where id = '00000000-0000-0000-0000-0000000000c1'$q$);

select pg_temp.como('00000000-0000-0000-0000-0000000000a5');
select pg_temp.ok('Ajudante vê a tarefa', exists (select 1 from public.tarefas where id = '00000000-0000-0000-0000-0000000000c1'));
select pg_temp.barra('Ajudante não muda a equipe',
  $q$update public.tarefas set equipe = '{}' where id = '00000000-0000-0000-0000-0000000000c1'$q$);
select pg_temp.passa('Ajudante inicia a tarefa',
  $q$update public.tarefas set status = 'em_execucao' where id = '00000000-0000-0000-0000-0000000000c1'$q$);
select pg_temp.passa('Ajudante pede material',
  $q$insert into public.compras (id, tarefa_id, itens, valor_estimado) values ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'Fio', 50)$q$);
select pg_temp.ok('Ajudante vê o próprio pedido', exists (select 1 from public.compras where id = '00000000-0000-0000-0000-0000000000d1'));
select pg_temp.admin();
select set_config('app.sistema', '1', true);
update public.compras set status = 'recusada' where id = '00000000-0000-0000-0000-0000000000d1';
select set_config('app.sistema', '', true);

-- N. Não consegui fazer -------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a6');
select pg_temp.barra('Quem não está na tarefa não devolve',
  $q$select public.nao_consegui('00000000-0000-0000-0000-0000000000c1', 'teste')$q$);
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select pg_temp.barra('Devolver exige motivo',
  $q$select public.nao_consegui('00000000-0000-0000-0000-0000000000c1', '  ')$q$);
select pg_temp.passa('Responsável devolve com motivo',
  $q$select public.nao_consegui('00000000-0000-0000-0000-0000000000c1', 'Faltou energia no prédio')$q$);
select pg_temp.admin();
select pg_temp.igual('Tarefa devolvida volta para A agendar, sem data',
  (select status || ' ' || coalesce(data::text, 'sem data') from public.tarefas where id = '00000000-0000-0000-0000-0000000000c1'), 'a_agendar sem data');
select pg_temp.ok('Gestão é avisada da devolução',
  exists (select 1 from public.notificacoes where pessoa_id = '00000000-0000-0000-0000-0000000000b1' and texto like '%não conseguiu fazer%'));

-- C. Conferência e mão de obra ------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
update public.tarefas set data = current_date + 30, data_fim = current_date + 32, valor_servico = 500, exige_conferencia = true,
       servico_pago_em = now(), conferida_em = now() where id = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.admin();
select pg_temp.ok('Gestão não marca pago/conferido direto na tabela',
  (select servico_pago_em is null and conferida_em is null from public.tarefas where id = '00000000-0000-0000-0000-0000000000c1'));

select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
update public.tarefas set status = 'em_execucao' where id = '00000000-0000-0000-0000-0000000000c1';
update public.tarefas set status = 'concluida' where id = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.barra('Profissional não confere o próprio serviço',
  $q$select public.conferir_tarefa('00000000-0000-0000-0000-0000000000c1', true)$q$);
select pg_temp.admin();
select pg_temp.ok('Com conferência, o Financeiro ainda não é avisado',
  not exists (select 1 from public.notificacoes where pessoa_id = '00000000-0000-0000-0000-0000000000b2' and texto like 'Serviço a pagar%'));
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select pg_temp.barra('Não paga antes da conferência', $q$select public.pagar_servico('00000000-0000-0000-0000-0000000000c1')$q$);

select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select pg_temp.barra('Pedir ajuste exige motivo', $q$select public.conferir_tarefa('00000000-0000-0000-0000-0000000000c1', false, '')$q$);
select pg_temp.passa('Gestão pede ajuste', $q$select public.conferir_tarefa('00000000-0000-0000-0000-0000000000c1', false, 'Refazer acabamento da tomada')$q$);
select pg_temp.admin();
select pg_temp.ok('Ajuste reabre a tarefa', (select status <> 'concluida' from public.tarefas where id = '00000000-0000-0000-0000-0000000000c1'));
select pg_temp.ok('Responsável e ajudante são avisados do ajuste',
  (select count(distinct pessoa_id) = 2 from public.notificacoes where texto like 'A Gestão pediu ajuste%'
     and pessoa_id in ('00000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-0000000000b5')));

select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
update public.tarefas set data = current_date + 30 where id = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
update public.tarefas set status = 'em_execucao' where id = '00000000-0000-0000-0000-0000000000c1';
update public.tarefas set status = 'concluida' where id = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select pg_temp.passa('Gestão confere', $q$select public.conferir_tarefa('00000000-0000-0000-0000-0000000000c1', true, 'Ficou bom')$q$);
select pg_temp.admin();
select pg_temp.ok('Conferida fica registrada com quem conferiu',
  (select conferida_por = '00000000-0000-0000-0000-0000000000b1' from public.tarefas where id = '00000000-0000-0000-0000-0000000000c1'));
select pg_temp.ok('Depois de conferida, o Financeiro é avisado',
  exists (select 1 from public.notificacoes where pessoa_id = '00000000-0000-0000-0000-0000000000b2' and texto like 'Serviço a pagar%'));

select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select pg_temp.passa('Financeiro paga a mão de obra', $q$select public.pagar_servico('00000000-0000-0000-0000-0000000000c1')$q$);
select pg_temp.barra('Não paga duas vezes', $q$select public.pagar_servico('00000000-0000-0000-0000-0000000000c1')$q$);
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select pg_temp.barra('Valor do serviço trava depois de pago',
  $q$update public.tarefas set valor_servico = 900 where id = '00000000-0000-0000-0000-0000000000c1'$q$);

insert into public.tarefas (id, espaco_id, especialidade, titulo, pessoa_id, data, periodo, valor_servico)
  values ('00000000-0000-0000-0000-0000000000c3', 'pcf', 'civil', 'T3', '00000000-0000-0000-0000-0000000000b6', current_date + 40, 'manha', 200);
select pg_temp.como('00000000-0000-0000-0000-0000000000a6');
update public.tarefas set status = 'em_execucao' where id = '00000000-0000-0000-0000-0000000000c3';
update public.tarefas set status = 'concluida' where id = '00000000-0000-0000-0000-0000000000c3';
select pg_temp.admin();
select pg_temp.igual('Sem conferência, o Financeiro é avisado ao concluir',
  (select count(*)::text from public.notificacoes where pessoa_id = '00000000-0000-0000-0000-0000000000b2' and texto like 'Serviço a pagar%'), '2');

-- P. Preventivas --------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into public.planos_manutencao (id, titulo, espaco_id, especialidade, pessoa_id, intervalo_meses, proxima, antecedencia_dias) values
  ('00000000-0000-0000-0000-0000000000e1', 'Prev1', 'pat', 'eletrica', '00000000-0000-0000-0000-0000000000b4', 3, current_date + 3, 7),
  ('00000000-0000-0000-0000-0000000000e2', 'Prev2', 'pcf', 'civil', '00000000-0000-0000-0000-0000000000b5', 6, current_date + 34, 40);
-- O Ajudante já está na T2 (Ponte RA, à tarde) no dia da Prev2 → a preventiva sai sem pessoa
update public.tarefas set data = current_date + 34 where id = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.passa('Gestão gera as preventivas', $q$select public.gerar_preventivas()$q$);
select pg_temp.admin();
select pg_temp.igual('Preventiva sai com a pessoa do plano',
  (select status || ' ' || (pessoa_id = '00000000-0000-0000-0000-0000000000b4') from public.tarefas where plano_id = '00000000-0000-0000-0000-0000000000e1'), 'agendada true');
select pg_temp.ok('Plano avança a próxima data',
  (select proxima > current_date + 3 from public.planos_manutencao where id = '00000000-0000-0000-0000-0000000000e1'));
select pg_temp.igual('Com conflito, a preventiva sai sem pessoa',
  (select coalesce(pessoa_id::text, 'sem pessoa') || ' ' || status from public.tarefas where plano_id = '00000000-0000-0000-0000-0000000000e2'), 'sem pessoa a_agendar');
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select pg_temp.igual('Gerar de novo não duplica', (select public.gerar_preventivas()::text), '0');
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select pg_temp.barra('Profissional não gera preventivas', $q$select public.gerar_preventivas()$q$);
