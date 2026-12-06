-- Valores em formato brasileiro (R$ 6.200,00) nos textos de histórico e avisos
create function public.brl(v numeric) returns text
language sql immutable set search_path = '' as $$
  select 'R$ ' || translate(to_char(v, 'FM999,999,990.00'), ',.', '.,')
$$;

create or replace function public.compras_depois() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_autor  text := public.nome_autor();
  v_tarefa record;
  v_esp    text;
  v_link   text := '/tarefas/' || new.tarefa_id;
  v_valor  text := coalesce(public.brl(coalesce(new.valor, new.valor_estimado)), '');
begin
  select t.*, e.curto as esp into v_tarefa
    from public.tarefas t join public.espacos e on e.id = t.espaco_id where t.id = new.tarefa_id;
  v_esp := v_tarefa.esp;

  if tg_op = 'INSERT' then
    insert into public.historico (tarefa_id, compra_id, autor, texto)
      values (new.tarefa_id, new.id, v_autor, 'Pedido de material: ' || new.itens);
    perform public.notificar_papel('financeiro',
      case when new.urgente then 'URGENTE · ' else '' end ||
      'Novo pedido de material: ' || new.itens || ' (' || v_autor || ', ' || v_esp || ')', '/compras');
  elsif new.status <> old.status then
    case new.status
      when 'conselho' then
        insert into public.historico (tarefa_id, compra_id, autor, texto)
          values (new.tarefa_id, new.id, v_autor, 'Pedido de ' || v_valor || ' enviado ao conselho: ' || new.itens);
        perform public.notificar_papel('secretaria', 'Levar à próxima reunião do conselho: ' || new.itens || ', ' || v_valor, '/conselho');
        perform public.notificar_pessoa(new.solicitante_id, 'Seu pedido está com o conselho: ' || new.itens, v_link);
      when 'aprovada' then
        insert into public.historico (tarefa_id, compra_id, autor, texto)
          values (new.tarefa_id, new.id, v_autor,
                  case when new.via_conselho then 'Conselho aprovou (reunião de ' || to_char(new.data_reuniao, 'DD/MM') || '): '
                       else 'Compra aprovada: ' end || new.itens);
        perform public.notificar_pessoa(new.solicitante_id, 'Seu pedido foi aprovado: ' || new.itens, v_link);
        if new.via_conselho then
          perform public.notificar_papel('financeiro', 'Conselho aprovou: ' || new.itens || '. Pode comprar.', '/compras');
        end if;
      when 'recusada' then
        insert into public.historico (tarefa_id, compra_id, autor, texto)
          values (new.tarefa_id, new.id, v_autor,
                  'Pedido recusado' || case when new.via_conselho then ' pelo conselho' else '' end || ': ' || new.itens);
        perform public.notificar_pessoa(new.solicitante_id, 'Pedido recusado: ' || new.itens || '. Fale com a Gestão.', v_link);
        perform public.notificar_papel('gestao', 'Pedido recusado: ' || new.itens || ' (' || v_esp || ')', v_link);
      when 'comprada' then
        insert into public.historico (tarefa_id, compra_id, autor, texto)
          values (new.tarefa_id, new.id, v_autor,
                  'Comprado' || coalesce(' em ' || new.fornecedor, '') || '. Previsão de chegada ' || to_char(new.previsao, 'DD/MM'));
        perform public.notificar_pessoa(new.solicitante_id,
          'Material comprado: ' || new.itens || '. Previsão: ' || to_char(new.previsao, 'DD/MM'), v_link);
      when 'recebida' then
        insert into public.historico (tarefa_id, compra_id, autor, texto)
          values (new.tarefa_id, new.id, v_autor,
                  'Material chegou (' || new.local_guarda || ', recebido por ' || new.recebido_por || '): ' || new.itens);
        if v_tarefa.pessoa_id is not null then
          perform public.notificar_pessoa(v_tarefa.pessoa_id,
            'Material disponível em ' || new.local_guarda || ': ' || new.itens, v_link);
        end if;
        perform public.notificar_papel('gestao', 'Material chegou: ' || new.itens || ' (' || v_tarefa.titulo || ')', v_link);
      when 'entregue' then
        insert into public.historico (tarefa_id, compra_id, autor, texto)
          values (new.tarefa_id, new.id, v_autor, 'Material retirado: ' || new.itens);
      else null;
    end case;
  end if;

  perform public.reavaliar_tarefa(new.tarefa_id);
  return null;
end $$;
