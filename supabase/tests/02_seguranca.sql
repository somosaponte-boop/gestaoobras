-- Segurança e governança: código de login, pedidos de material, excluir x cancelar, WhatsApp e arquivos.

-- A. Código de login ---------------------------------------------------------
insert into public.codigos_login (pessoa_id, codigo_hash, codigo_visivel, expira_em)
  values ('00000000-0000-0000-0000-0000000000b4', 'certo', '123456', now() + interval '10 min');
select pg_temp.igual('Código errado conta a tentativa', public.conferir_codigo('00000000-0000-0000-0000-0000000000b4', 'errado'), 'errado:4');
select public.conferir_codigo('00000000-0000-0000-0000-0000000000b4', 'errado') from generate_series(1, 4);
select pg_temp.igual('Após 5 erros, nem o código certo entra', public.conferir_codigo('00000000-0000-0000-0000-0000000000b4', 'certo'), 'bloqueado');
update public.codigos_login set tentativas = 0 where pessoa_id = '00000000-0000-0000-0000-0000000000b4';
select pg_temp.igual('Código certo entra', public.conferir_codigo('00000000-0000-0000-0000-0000000000b4', 'certo'), 'ok');
select pg_temp.igual('Código usado é apagado', (select count(*)::text from public.codigos_login where pessoa_id = '00000000-0000-0000-0000-0000000000b4'), '0');
insert into public.codigos_login (pessoa_id, codigo_hash, expira_em) values ('00000000-0000-0000-0000-0000000000b4', 'certo', now() - interval '1 min');
select pg_temp.ok('Código vencido não entra', public.conferir_codigo('00000000-0000-0000-0000-0000000000b4', 'certo') <> 'ok');
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select pg_temp.barra('Usuário comum não chama a conferência de código',
  $q$select public.conferir_codigo('00000000-0000-0000-0000-0000000000b4', 'certo')$q$);
select pg_temp.admin();

-- B. Pedidos de material ------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into public.tarefas (id, espaco_id, especialidade, titulo, pessoa_id, data, periodo, created_by)
  values ('00000000-0000-0000-0000-0000000000c1', 'pat', 'eletrica', 'T1', '00000000-0000-0000-0000-0000000000b4', current_date + 20, 'manha', '00000000-0000-0000-0000-0000000000b3');
select pg_temp.admin();
select pg_temp.ok('Autor da tarefa é quem criou, não o que foi enviado',
  (select created_by = '00000000-0000-0000-0000-0000000000b1' from public.tarefas where id = '00000000-0000-0000-0000-0000000000c1'));

select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
insert into public.compras (id, tarefa_id, itens, valor_estimado, valor, fornecedor, solicitante_id) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'Cabo', 100, 999, 'Loja X', '00000000-0000-0000-0000-0000000000b1');
insert into public.compras (id, tarefa_id, itens, valor_estimado) values
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1', 'Quadro', 100),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000c1', 'Fita', 10);
select pg_temp.admin();
select pg_temp.ok('Pedido do profissional ignora valor, fornecedor e solicitante enviados',
  (select valor is null and fornecedor is null and solicitante_id = '00000000-0000-0000-0000-0000000000b4' from public.compras where id = '00000000-0000-0000-0000-0000000000d1'));

select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
update public.compras set status = 'aprovada', valor = 2500 where id = '00000000-0000-0000-0000-0000000000d1';
select pg_temp.barra('Financeiro não muda o valor fora de uma etapa',
  $q$update public.compras set valor = 1 where id = '00000000-0000-0000-0000-0000000000d1'$q$);
select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select pg_temp.barra('Secretaria não muda o fornecedor',
  $q$update public.compras set fornecedor = 'Outro' where id = '00000000-0000-0000-0000-0000000000d1'$q$);
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select pg_temp.barra('Pagar 20% acima do aprovado exige justificativa',
  $q$update public.compras set status = 'comprada', valor = 3000, previsao = current_date + 3 where id = '00000000-0000-0000-0000-0000000000d1'$q$);
select pg_temp.passa('Com justificativa, passa',
  $q$update public.compras set status = 'comprada', valor = 3000, previsao = current_date + 3, justificativa_valor = 'frete' where id = '00000000-0000-0000-0000-0000000000d1'$q$);

update public.compras set status = 'aprovada', valor = 4500 where id = '00000000-0000-0000-0000-0000000000d2';
select pg_temp.barra('Pagar acima do limite sem conselho é barrado',
  $q$update public.compras set status = 'comprada', valor = 5250, previsao = current_date + 3 where id = '00000000-0000-0000-0000-0000000000d2'$q$);
select pg_temp.passa('Financeiro devolve ao conselho com justificativa',
  $q$update public.compras set status = 'conselho', valor = 5250, justificativa_valor = 'reajuste' where id = '00000000-0000-0000-0000-0000000000d2'$q$);
select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
update public.compras set status = 'aprovada', data_reuniao = current_date where id = '00000000-0000-0000-0000-0000000000d2';
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select pg_temp.passa('Até 10% acima do aprovado pelo conselho passa sem justificar',
  $q$update public.compras set status = 'comprada', valor = 5500, previsao = current_date + 3 where id = '00000000-0000-0000-0000-0000000000d2'$q$);

-- C. Excluir x cancelar -------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select pg_temp.barra('Tarefa com compra paga não pode ser apagada',
  $q$delete from public.tarefas where id = '00000000-0000-0000-0000-0000000000c1'$q$);
insert into public.tarefas (id, espaco_id, especialidade, titulo) values ('00000000-0000-0000-0000-0000000000c2', 'pat', 'eletrica', 'T2');
delete from public.tarefas where id = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.admin();
select pg_temp.ok('Tarefa sem gasto pode ser apagada', not exists (select 1 from public.tarefas where id = '00000000-0000-0000-0000-0000000000c2'));
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into public.tarefas (id, espaco_id, especialidade, titulo, pessoa_id, data, periodo)
  values ('00000000-0000-0000-0000-0000000000c3', 'pat', 'eletrica', 'T3', '00000000-0000-0000-0000-0000000000b4', current_date + 21, 'manha');
update public.tarefas set status = 'concluida', motivo_cancelamento = 'Conselho adiou' where id = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.admin();
select pg_temp.ok('Cancelar registra a data', (select cancelada_em is not null from public.tarefas where id = '00000000-0000-0000-0000-0000000000c1'));
select pg_temp.igual('Cancelar mantém o que já foi comprado e recusa o resto',
  (select string_agg(status, ',' order by id) from public.compras where tarefa_id = '00000000-0000-0000-0000-0000000000c1'), 'comprada,comprada,recusada');
select pg_temp.ok('Profissional é avisado do cancelamento',
  exists (select 1 from public.notificacoes where pessoa_id = '00000000-0000-0000-0000-0000000000b4' and texto like 'Tarefa cancelada%'));
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select pg_temp.barra('Profissional não cancela tarefa',
  $q$update public.tarefas set motivo_cancelamento = 'quero', status = 'concluida' where id = '00000000-0000-0000-0000-0000000000c3'$q$);

-- D. WhatsApp -----------------------------------------------------------------
select pg_temp.barra('Profissional não lê o WhatsApp dos outros', $q$select whatsapp from public.pessoas limit 1$q$);
select pg_temp.igual('Profissional só vê o próprio contato', (select count(*)::text from public.contatos_equipe()), '1');
select pg_temp.ok('Profissional ainda lê os nomes', (select count(*) >= 6 from public.pessoas));
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select pg_temp.ok('Financeiro vê todos os contatos', (select count(*) >= 6 from public.contatos_equipe()));

-- E. Arquivos -----------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select pg_temp.passa('Profissional envia foto na pasta da própria tarefa',
  $q$insert into storage.objects (bucket_id, name) values ('anexos', '00000000-0000-0000-0000-0000000000c3/foto.jpg')$q$);
select pg_temp.barra('Foto fora da pasta de uma tarefa é barrada',
  $q$insert into storage.objects (bucket_id, name) values ('anexos', 'qualquer/foto.jpg')$q$);
select pg_temp.barra('Anexo apontando para outra pasta é barrado',
  $q$insert into public.anexos (tarefa_id, path, autor_id) values ('00000000-0000-0000-0000-0000000000c3', 'outra/foto.jpg', '00000000-0000-0000-0000-0000000000b4')$q$);
select pg_temp.admin();
select pg_temp.ok('Bucket de anexos limita tamanho e tipo',
  (select file_size_limit is not null and allowed_mime_types is not null from storage.buckets where id = 'anexos'));

-- F. Pedido cancelado junto com a tarefa x recusado -----------------------------
select pg_temp.admin();
select pg_temp.igual('Pedido encerrado pelo cancelamento da tarefa fica marcado como cancelado',
  (select string_agg(status || ':' || (cancelada_em is not null), ',' order by id) from public.compras where tarefa_id = '00000000-0000-0000-0000-0000000000c1'),
  'comprada:false,comprada:false,recusada:true');
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
insert into public.compras (id, tarefa_id, itens, valor_estimado) values ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000c3', 'Luva', 30);
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select pg_temp.barra('Ninguém marca um pedido como cancelado à mão',
  $q$update public.compras set status = 'recusada', cancelada_em = now() where id = '00000000-0000-0000-0000-0000000000d4'$q$);
update public.compras set status = 'recusada' where id = '00000000-0000-0000-0000-0000000000d4';
select pg_temp.admin();
select pg_temp.igual('Recusa do Financeiro continua sendo recusa',
  (select status || ':' || (cancelada_em is not null) from public.compras where id = '00000000-0000-0000-0000-0000000000d4'), 'recusada:false');
