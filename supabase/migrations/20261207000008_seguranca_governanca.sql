-- =====================================================================
-- Segurança e governança
--  1. Código de login: tentativa contada antes de comparar (sem força bruta em paralelo)
--  2. Compras: valor pago com teto; acima do limite volta ao conselho; campos por papel
--  3. Tarefas: cancelar em vez de excluir quando já houve gasto
--  4. Arquivos: limite de tamanho/tipo e envio só para a pasta de uma tarefa visível
--  5. WhatsApp da equipe visível só para a equipe administrativa
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Código de login
-- ---------------------------------------------------------------------
-- Conta a tentativa e compara numa única operação (a linha fica travada durante a conferência).
-- Retorna: ok | sem_codigo | expirado | bloqueado | errado:<restantes>
create function public.conferir_codigo(p_pessoa uuid, p_hash text) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.codigos_login;
begin
  update public.codigos_login set tentativas = tentativas + 1
   where pessoa_id = p_pessoa and tentativas < 5 and expira_em > now()
  returning * into r;
  if not found then
    select * into r from public.codigos_login where pessoa_id = p_pessoa;
    if not found then return 'sem_codigo'; end if;
    if r.expira_em <= now() then return 'expirado'; end if;
    return 'bloqueado';
  end if;
  if r.codigo_hash = p_hash then
    delete from public.codigos_login where pessoa_id = p_pessoa;
    return 'ok';
  end if;
  return 'errado:' || (5 - r.tentativas);
end $$;
revoke all on function public.conferir_codigo(uuid, text) from public, anon, authenticated;
grant execute on function public.conferir_codigo(uuid, text) to service_role;

-- ---------------------------------------------------------------------
-- 2. Compras
-- ---------------------------------------------------------------------
alter table public.compras
  add column valor_aprovado      numeric(12,2),   -- valor que o Financeiro (ou o conselho) aprovou
  add column justificativa_valor text;            -- motivo quando o valor pago passa do aprovado

update public.compras set valor_aprovado = coalesce(valor, valor_estimado)
 where status in ('aprovada','comprada','recebida','entregue') and valor_aprovado is null;

create or replace function public.compras_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_fin    boolean := public.tem_papel('financeiro') or public.tem_papel('gestao');
  v_sec    boolean := public.tem_papel('secretaria') or public.tem_papel('gestao');
  v_limite numeric;
  v_mudou  text[];
  v_pode   text[] := '{}';
  v_teto   numeric;
  v_pago   numeric;
begin
  select limite_conselho into v_limite from public.config where id = 1;

  if tg_op = 'INSERT' then
    -- Pedido novo: quem pede é quem está logado; campos de análise começam vazios
    if auth.uid() is not null and not public.modo_sistema() then
      new.solicitante_id := public.minha_pessoa();
      new.valor := null; new.obs_financeiro := null; new.decisao_conselho := null;
      new.data_reuniao := null; new.ata := null; new.fornecedor := null; new.previsao := null;
      new.comprado_em := null; new.local_guarda := null; new.recebido_por := null;
      new.recebido_em := null; new.retirado_em := null;
      new.valor_aprovado := null; new.justificativa_valor := null;
    end if;
    new.status := 'solicitada';
    new.via_conselho := false;
    return new;
  end if;

  new.updated_at := now();
  if public.modo_sistema() or auth.uid() is null then return new; end if;

  -- Campos que o usuário tentou mudar (antes de qualquer ajuste feito aqui)
  select coalesce(array_agg(n.key), '{}') into v_mudou
    from jsonb_each(to_jsonb(new)) n
   where n.key <> 'updated_at' and n.value is distinct from (to_jsonb(old) -> n.key);

  if new.status is distinct from old.status then
    case
      when old.status = 'solicitada' and new.status in ('aprovada','recusada') then
        if not v_fin then raise exception 'Só o Financeiro analisa pedidos.'; end if;
        v_pode := array['status','valor','obs_financeiro'];
        if new.status = 'aprovada' then
          if coalesce(new.valor, new.valor_estimado, 0) >= v_limite then
            new.status := 'conselho';
            new.via_conselho := true;
          else
            new.valor_aprovado := coalesce(new.valor, new.valor_estimado);
          end if;
        end if;

      when old.status = 'conselho' and new.status in ('aprovada','recusada') then
        if not v_sec then raise exception 'Só a Secretaria registra a decisão do conselho.'; end if;
        if new.data_reuniao is null then raise exception 'Informe a data da reunião.'; end if;
        v_pode := array['status','data_reuniao','ata'];
        new.decisao_conselho := case when new.status = 'aprovada' then 'aprovado' else 'recusado' end;
        if new.status = 'aprovada' then new.valor_aprovado := coalesce(new.valor, new.valor_estimado); end if;

      -- O valor subiu depois da aprovação: o Financeiro reenvia ao conselho
      when old.status = 'aprovada' and new.status = 'conselho' then
        if not v_fin then raise exception 'Só o Financeiro reenvia ao conselho.'; end if;
        if coalesce(new.valor, 0) <= 0 then raise exception 'Informe o novo valor.'; end if;
        v_pode := array['status','valor','obs_financeiro','justificativa_valor'];
        new.via_conselho := true;
        new.decisao_conselho := null; new.data_reuniao := null; new.ata := null;
        new.valor_aprovado := null;

      when old.status = 'aprovada' and new.status = 'comprada' then
        if not v_fin then raise exception 'Só o Financeiro registra a compra.'; end if;
        if new.previsao is null then raise exception 'Informe a previsão de chegada.'; end if;
        v_pode := array['status','valor','fornecedor','previsao','obs_financeiro','justificativa_valor'];
        v_teto := coalesce(old.valor_aprovado, old.valor, old.valor_estimado, 0);
        v_pago := coalesce(new.valor, v_teto);
        new.valor := v_pago;
        -- Sem conselho, não pode passar do limite; com conselho, não pode passar 10% do que foi aprovado
        if (not old.via_conselho and v_pago >= v_limite)
           or (old.via_conselho and v_pago > round(v_teto * 1.10, 2)) then
          raise exception 'REENVIAR_CONSELHO: %', public.brl(v_teto) using errcode = 'P0001';
        end if;
        -- Mais de 10% acima do aprovado (abaixo do limite): precisa de justificativa
        if v_pago > round(v_teto * 1.10, 2) and coalesce(trim(new.justificativa_valor), '') = '' then
          raise exception 'JUSTIFICAR_VALOR: %', public.brl(v_teto) using errcode = 'P0001';
        end if;
        new.comprado_em := now();

      when old.status = 'comprada' and new.status = 'recebida' then
        -- qualquer pessoa da equipe pode registrar a chegada
        v_pode := array['status','local_guarda','recebido_por'];
        if coalesce(trim(new.local_guarda), '') = '' then raise exception 'Informe onde o material foi guardado.'; end if;
        new.recebido_em := now();
        new.recebido_por := coalesce(nullif(trim(new.recebido_por), ''), public.nome_autor());

      when old.status = 'recebida' and new.status = 'entregue' then
        if not (v_sec or exists (select 1 from public.tarefas t
                                 where t.id = new.tarefa_id and t.pessoa_id = public.minha_pessoa())) then
          raise exception 'Só a Secretaria ou o profissional da tarefa confirmam a retirada.';
        end if;
        v_pode := array['status'];
        new.retirado_em := now();

      else
        raise exception 'Mudança de status do pedido não permitida (% → %).', old.status, new.status;
    end case;
  else
    -- Sem mudança de status: só ajustes pontuais do Financeiro
    if v_fin and old.status = 'comprada' then
      v_pode := array['previsao','fornecedor','obs_financeiro'];
    elsif v_fin and old.status in ('solicitada','conselho','aprovada') then
      v_pode := array['obs_financeiro'];
    end if;
  end if;

  if not (v_mudou <@ v_pode) then
    raise exception 'Sem permissão para alterar: %',
      array_to_string(array(select unnest(v_mudou) except select unnest(v_pode)), ', ');
  end if;
  return new;
end $$;

create or replace function public.compras_depois() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_autor     text := public.nome_autor();
  v_tarefa    record;
  v_esp       text;
  v_link      text := '/tarefas/' || new.tarefa_id;
  v_valor     text := coalesce(public.brl(coalesce(new.valor, new.valor_estimado)), '');
  v_cancelando boolean := coalesce(current_setting('app.cancelando', true), '') = '1';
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
          values (new.tarefa_id, new.id, v_autor,
                  case when old.status = 'aprovada'
                       then 'Reenviado ao conselho: o valor passou de ' || public.brl(coalesce(old.valor_aprovado, old.valor, old.valor_estimado))
                            || ' para ' || v_valor || coalesce('. Motivo: ' || nullif(trim(new.justificativa_valor), ''), '') || ' (' || new.itens || ')'
                       else 'Pedido de ' || v_valor || ' enviado ao conselho: ' || new.itens end);
        perform public.notificar_papel('secretaria', 'Levar à próxima reunião do conselho: ' || new.itens || ', ' || v_valor, '/conselho');
        perform public.notificar_pessoa(new.solicitante_id, 'Seu pedido está com o conselho: ' || new.itens, v_link);
      when 'aprovada' then
        insert into public.historico (tarefa_id, compra_id, autor, texto)
          values (new.tarefa_id, new.id, v_autor,
                  case when new.via_conselho then 'Conselho aprovou (reunião de ' || to_char(new.data_reuniao, 'DD/MM') || '): '
                       else 'Compra aprovada: ' end || new.itens || ', ' || v_valor);
        perform public.notificar_pessoa(new.solicitante_id, 'Seu pedido foi aprovado: ' || new.itens, v_link);
        if new.via_conselho then
          perform public.notificar_papel('financeiro', 'Conselho aprovou: ' || new.itens || '. Pode comprar.', '/compras');
        end if;
      when 'recusada' then
        if v_cancelando then
          insert into public.historico (tarefa_id, compra_id, autor, texto)
            values (new.tarefa_id, new.id, 'Sistema', 'Pedido cancelado junto com a tarefa: ' || new.itens);
        else
          insert into public.historico (tarefa_id, compra_id, autor, texto)
            values (new.tarefa_id, new.id, v_autor,
                    'Pedido recusado' || case when new.via_conselho then ' pelo conselho' else '' end || ': ' || new.itens);
          perform public.notificar_pessoa(new.solicitante_id, 'Pedido recusado: ' || new.itens || '. Fale com a Gestão.', v_link);
          perform public.notificar_papel('gestao', 'Pedido recusado: ' || new.itens || ' (' || v_esp || ')', v_link);
        end if;
      when 'comprada' then
        insert into public.historico (tarefa_id, compra_id, autor, texto)
          values (new.tarefa_id, new.id, v_autor,
                  'Comprado' || coalesce(' em ' || new.fornecedor, '') || ' por ' || v_valor
                  || case when new.valor > coalesce(new.valor_aprovado, new.valor)
                          then ' (aprovado: ' || public.brl(new.valor_aprovado) || ')' else '' end
                  || coalesce('. Justificativa: ' || nullif(trim(new.justificativa_valor), ''), '')
                  || '. Previsão de chegada ' || to_char(new.previsao, 'DD/MM'));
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

-- ---------------------------------------------------------------------
-- 3. Tarefas: cancelar em vez de excluir
-- ---------------------------------------------------------------------
-- Cancelada = encerrada (status concluída) com motivo; some das listas abertas e mantém histórico e gastos
alter table public.tarefas
  add column cancelada_em        timestamptz,
  add column motivo_cancelamento text;

create or replace function public.tarefas_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_gestao boolean := public.tem_papel('gestao');
  v_base   text;
  v_conf   text;
begin
  if not public.modo_sistema() and auth.uid() is not null and not v_gestao then
    if tg_op = 'INSERT' then
      -- quem não é Gestão só pode reportar problema (sem escalar ninguém)
      if new.pessoa_id is not null or new.data is not null then
        raise exception 'Só a Gestão pode escalar profissionais.';
      end if;
    else
      if (new.titulo, new.descricao, new.espaco_id, new.especialidade, new.projeto_id, new.pessoa_id,
          new.data, new.periodo, new.hora_inicio, new.hora_fim, new.prioridade,
          new.excecao_justificativa, new.motivo_cancelamento, new.created_by)
         is distinct from
         (old.titulo, old.descricao, old.espaco_id, old.especialidade, old.projeto_id, old.pessoa_id,
          old.data, old.periodo, old.hora_inicio, old.hora_fim, old.prioridade,
          old.excecao_justificativa, old.motivo_cancelamento, old.created_by) then
        raise exception 'Só a Gestão pode editar a tarefa.';
      end if;
      if new.status <> old.status
         and not (old.status = 'agendada'    and new.status = 'em_execucao')
         and not (old.status = 'em_execucao' and new.status = 'concluida') then
        raise exception 'Mudança de status não permitida.';
      end if;
    end if;
  end if;

  if tg_op = 'INSERT' then
    -- quem cria é sempre quem está logado
    if auth.uid() is not null and not public.modo_sistema() then
      new.created_by := public.minha_pessoa();
    end if;
    new.cancelada_em := null;
    if new.status <> 'concluida' then new.motivo_cancelamento := null; end if;
  end if;
  new.updated_at := now();

  if new.periodo <> 'horario' then
    new.hora_inicio := null; new.hora_fim := null;
  end if;

  -- Status derivado (exceto em execução / concluída, que são marcados à mão)
  if new.status not in ('em_execucao','concluida') then
    if tg_op = 'UPDATE' and exists (select 1 from public.compras c
                  where c.tarefa_id = new.id and c.status in ('solicitada','conselho','aprovada','comprada')) then
      new.status := 'aguardando_material';
    elsif new.pessoa_id is not null and new.data is not null then
      new.status := 'agendada';
    else
      new.status := 'a_agendar';
    end if;
  end if;
  if new.status = 'concluida' and (tg_op = 'INSERT' or old.status <> 'concluida') then
    new.concluida_em := now();
    new.cancelada_em := case when coalesce(trim(new.motivo_cancelamento), '') <> '' then now() end;
    if new.cancelada_em is null then new.motivo_cancelamento := null; end if;
  elsif new.status = 'concluida' then
    -- já encerrada: o registro do cancelamento não muda
    new.cancelada_em := old.cancelada_em;
    new.motivo_cancelamento := old.motivo_cancelamento;
  else
    new.concluida_em := null;
    new.cancelada_em := null;
    new.motivo_cancelamento := null;
  end if;

  -- Conflito de agenda
  if new.pessoa_id is not null and new.data is not null and new.status <> 'concluida'
     and (tg_op = 'INSERT'
          or (new.pessoa_id, new.data, new.periodo, new.hora_inicio, new.hora_fim, new.espaco_id)
             is distinct from
             (old.pessoa_id, old.data, old.periodo, old.hora_inicio, old.hora_fim, old.espaco_id)) then
    select espaco_fixo into v_base from public.pessoas where id = new.pessoa_id;
    select string_agg(c.titulo || ' (' || e.curto || ')', ', ') into v_conf
      from public.conflitos_tarefa(new.pessoa_id, new.data, new.periodo, new.hora_inicio,
                                   new.hora_fim, new.espaco_id, new.id) c
      join public.espacos e on e.id = c.espaco_id;
    if v_base is not null and v_base <> new.espaco_id then
      v_conf := concat_ws(', ', v_conf, 'lotação fixa em outro espaço');
    end if;
    if v_conf is not null and coalesce(trim(new.excecao_justificativa), '') = '' then
      raise exception 'CONFLITO_AGENDA: %', v_conf using errcode = 'P0001';
    end if;
  end if;

  return new;
end $$;

create or replace function public.tarefas_depois() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_autor text := public.nome_autor();
  v_esp   text;
  v_quando text;
begin
  select curto into v_esp from public.espacos where id = new.espaco_id;
  v_quando := case when new.data is null then null
                   else to_char(new.data, 'DD/MM') || ' (' ||
                        public.periodo_txt(new.periodo, new.hora_inicio, new.hora_fim) || ')' end;

  if tg_op = 'INSERT' then
    insert into public.historico (tarefa_id, autor, texto) values (new.id, v_autor, 'Demanda criada');
    if not public.tem_papel('gestao') and auth.uid() is not null then
      perform public.notificar_papel('gestao',
        'Problema reportado por ' || v_autor || ': ' || new.titulo || ' (' || v_esp || ')', '/tarefas/' || new.id);
    end if;
    if new.pessoa_id is not null and new.data is not null then
      insert into public.historico (tarefa_id, autor, texto)
        values (new.id, v_autor, 'Agendada para ' || v_quando);
      perform public.notificar_pessoa(new.pessoa_id,
        'Você foi escalado: ' || new.titulo || ', ' || v_esp || ', ' || v_quando, '/tarefas/' || new.id);
    end if;
  else
    if (new.pessoa_id, new.data, new.periodo, new.hora_inicio, new.hora_fim)
       is distinct from (old.pessoa_id, old.data, old.periodo, old.hora_inicio, old.hora_fim) then
      insert into public.historico (tarefa_id, autor, texto) values (new.id, v_autor,
        case when new.data is null then 'Data removida'
             else 'Agendada para ' || v_quando || coalesce(' com ' ||
                  (select nome from public.pessoas where id = new.pessoa_id), '') end);
      if new.pessoa_id is not null and new.data is not null then
        perform public.notificar_pessoa(new.pessoa_id,
          'Você foi escalado: ' || new.titulo || ', ' || v_esp || ', ' || v_quando, '/tarefas/' || new.id);
      end if;
      if old.pessoa_id is not null and old.pessoa_id is distinct from new.pessoa_id then
        perform public.notificar_pessoa(old.pessoa_id,
          'Você não está mais escalado em: ' || new.titulo || ' (' || v_esp || ')', null);
      end if;
    end if;
    if new.excecao_justificativa is distinct from old.excecao_justificativa
       and coalesce(trim(new.excecao_justificativa), '') <> '' then
      insert into public.historico (tarefa_id, autor, texto)
        values (new.id, v_autor, 'Exceção de agenda autorizada: ' || new.excecao_justificativa);
    end if;
    if new.status <> old.status then
      if new.status = 'em_execucao' then
        insert into public.historico (tarefa_id, autor, texto) values (new.id, v_autor, 'Iniciada');
        perform public.notificar_papel('gestao', v_autor || ' iniciou "' || new.titulo || '" (' || v_esp || ')', '/tarefas/' || new.id);
      elsif new.status = 'concluida' and new.cancelada_em is not null then
        insert into public.historico (tarefa_id, autor, texto)
          values (new.id, v_autor, 'Tarefa cancelada: ' || new.motivo_cancelamento);
        if new.pessoa_id is not null then
          perform public.notificar_pessoa(new.pessoa_id,
            'Tarefa cancelada: ' || new.titulo || ' (' || v_esp || ')', '/tarefas/' || new.id);
        end if;
        -- Pedidos ainda não comprados são cancelados; o que já foi comprado segue até chegar
        perform set_config('app.sistema', '1', true);
        perform set_config('app.cancelando', '1', true);
        update public.compras set status = 'recusada', obs_financeiro = coalesce(obs_financeiro || ' · ', '') || 'Tarefa cancelada'
         where tarefa_id = new.id and status in ('solicitada','conselho','aprovada');
        perform set_config('app.cancelando', '', true);
        perform set_config('app.sistema', '', true);
      elsif new.status = 'concluida' then
        insert into public.historico (tarefa_id, autor, texto) values (new.id, v_autor, 'Concluída');
        perform public.notificar_papel('gestao', 'Concluída: "' || new.titulo || '" (' || v_esp || ')', '/tarefas/' || new.id);
      elsif old.status = 'aguardando_material' then
        insert into public.historico (tarefa_id, autor, texto) values (new.id, 'Sistema', 'Tarefa liberada: material disponível');
      end if;
    end if;
  end if;
  return null;
end $$;

-- Material guardado só recebe baixa quando a tarefa é concluída de fato (não cancelada)
create or replace function public.concluir_baixa_material() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'concluida' and old.status <> 'concluida' and new.cancelada_em is null then
    perform set_config('app.sistema', '1', true);
    update public.compras set status = 'entregue', retirado_em = now()
      where tarefa_id = new.id and status = 'recebida';
    perform set_config('app.sistema', '', true);
  end if;
  return null;
end $$;

-- Tarefa com compra aprovada ou paga não pode ser apagada (o registro financeiro ficaria sem dono)
create function public.tarefas_antes_apagar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.compras c
              where c.tarefa_id = old.id
                and (c.via_conselho or c.valor_aprovado is not null
                     or c.status in ('aprovada','comprada','recebida','entregue'))) then
    raise exception 'TAREFA_COM_GASTO' using errcode = 'P0001';
  end if;
  return old;
end $$;
create trigger tarefas_apagar before delete on public.tarefas
for each row execute function public.tarefas_antes_apagar();

-- ---------------------------------------------------------------------
-- 4. Arquivos
-- ---------------------------------------------------------------------
update storage.buckets
   set file_size_limit = 10485760,   -- 10 MB
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf']
 where id = 'anexos';

-- Envio só para a pasta de uma tarefa que a pessoa enxerga (caminho: <tarefa_id>/<arquivo>)
drop policy anexos_upload on storage.objects;
create policy anexos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos'
              and exists (select 1 from public.tarefas t where t.id::text = (storage.foldername(name))[1]));

drop policy anexos_criar on public.anexos;
create policy anexos_criar on public.anexos for insert to authenticated
  with check (autor_id = public.minha_pessoa()
              and tarefa_id is not null
              and exists (select 1 from public.tarefas t where t.id = tarefa_id)
              and split_part(path, '/', 1) = tarefa_id::text
              and (compra_id is null or exists (select 1 from public.compras c
                                                 where c.id = compra_id and c.tarefa_id = anexos.tarefa_id)));

-- ---------------------------------------------------------------------
-- 5. WhatsApp: só a equipe administrativa vê o de todos; cada um vê o seu
-- ---------------------------------------------------------------------
revoke select on public.pessoas from authenticated;
grant select (id, user_id, nome, especialidade, vinculo, empresa, espaco_fixo, papeis, ativo, created_at, onboarding_em)
  on public.pessoas to authenticated;

create function public.contatos_equipe() returns table (id uuid, whatsapp text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.whatsapp from public.pessoas p
   where public.eh_equipe_adm() or p.user_id = auth.uid()
$$;
revoke all on function public.contatos_equipe() from public, anon;
grant execute on function public.contatos_equipe() to authenticated;
