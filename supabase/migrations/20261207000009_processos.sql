-- =====================================================================
-- Processos: equipe na tarefa, vários dias, "não consegui fazer",
-- mão de obra, conferência, manutenção preventiva
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Novos campos
-- ---------------------------------------------------------------------
create table public.planos_manutencao (
  id                uuid primary key default gen_random_uuid(),
  titulo            text not null,
  descricao         text,
  espaco_id         text not null references public.espacos,
  especialidade     text not null references public.especialidades,
  pessoa_id         uuid references public.pessoas on delete set null,
  periodo           text not null default 'manha' check (periodo in ('manha','tarde','noite','integral')),
  intervalo_meses   int  not null check (intervalo_meses between 1 and 60),
  proxima           date not null,
  antecedencia_dias int  not null default 7 check (antecedencia_dias between 0 and 60),
  valor_servico     numeric(12,2) check (valor_servico is null or valor_servico > 0),
  exige_conferencia boolean not null default false,
  ativo             boolean not null default true,
  ultima_gerada     date,
  created_at        timestamptz not null default now()
);
alter table public.planos_manutencao enable row level security;
create policy planos_ler on public.planos_manutencao for select to authenticated
  using (public.eh_equipe_adm());
create policy planos_gestao on public.planos_manutencao for all to authenticated
  using (public.tem_papel('gestao')) with check (public.tem_papel('gestao'));

alter table public.tarefas
  add column equipe            uuid[] not null default '{}',   -- ajudantes (além do responsável)
  add column data_fim          date,                            -- tarefas de vários dias
  add column valor_servico     numeric(12,2),                   -- mão de obra combinada
  add column servico_pago_em   timestamptz,
  add column servico_pago_por  uuid references public.pessoas,
  add column exige_conferencia boolean not null default false,
  add column conferida_em      timestamptz,
  add column conferida_por     uuid references public.pessoas,
  add column plano_id          uuid references public.planos_manutencao on delete set null,
  add constraint data_fim_valida check (data_fim is null or (data is not null and data_fim > data)),
  add constraint valor_servico_valido check (valor_servico is null or valor_servico > 0);
create index on public.tarefas (plano_id);
create index on public.tarefas using gin (equipe);

-- ---------------------------------------------------------------------
-- 2. Conflito de agenda: vale para responsável e ajudantes, em qualquer dia do intervalo
-- ---------------------------------------------------------------------
drop function public.conflitos_tarefa(uuid, date, text, time, time, text, uuid);
create function public.conflitos_tarefa(
  p_pessoa uuid, p_data date, p_data_fim date, p_periodo text, p_ini time, p_fim time,
  p_espaco text, p_ignorar uuid default null)
returns table (tarefa_id uuid, titulo text, espaco_id text, tipo text)
language sql stable security definer set search_path = '' as $$
  select t.id, t.titulo, t.espaco_id,
         case when e1.grupo_rua <> e2.grupo_rua then 'endereco' else 'horario' end
  from public.tarefas t
  join public.espacos e1 on e1.id = t.espaco_id
  join public.espacos e2 on e2.id = p_espaco
  where (t.pessoa_id = p_pessoa or p_pessoa = any (t.equipe))
    and t.data is not null
    and t.data <= coalesce(p_data_fim, p_data)
    and coalesce(t.data_fim, t.data) >= p_data
    and t.status <> 'concluida'
    and t.id is distinct from p_ignorar
    and t.espaco_id <> p_espaco
    and (e1.grupo_rua <> e2.grupo_rua
         or public.faixa(t.periodo, t.hora_inicio, t.hora_fim) && public.faixa(p_periodo, p_ini, p_fim))
$$;
revoke all on function public.conflitos_tarefa(uuid, date, date, text, time, time, text, uuid) from public, anon;
grant execute on function public.conflitos_tarefa(uuid, date, date, text, time, time, text, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Gatilhos da tarefa
-- ---------------------------------------------------------------------
create or replace function public.tarefas_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_gestao  boolean := public.tem_papel('gestao');
  v_sistema boolean := public.modo_sistema();
  v_conf    text;
  v_um      text;
  v_p       uuid;
  v_nome    text;
  v_base    text;
begin
  if not v_sistema and auth.uid() is not null and not v_gestao then
    if tg_op = 'INSERT' then
      -- quem não é Gestão só pode reportar problema (sem escalar ninguém)
      if new.pessoa_id is not null or new.data is not null or cardinality(coalesce(new.equipe, '{}')) > 0 then
        raise exception 'Só a Gestão pode escalar profissionais.';
      end if;
      new.data_fim := null; new.valor_servico := null; new.exige_conferencia := false; new.plano_id := null;
    else
      if (new.titulo, new.descricao, new.espaco_id, new.especialidade, new.projeto_id, new.pessoa_id,
          new.data, new.periodo, new.hora_inicio, new.hora_fim, new.prioridade,
          new.excecao_justificativa, new.motivo_cancelamento, new.created_by,
          new.equipe, new.data_fim, new.valor_servico, new.exige_conferencia, new.plano_id)
         is distinct from
         (old.titulo, old.descricao, old.espaco_id, old.especialidade, old.projeto_id, old.pessoa_id,
          old.data, old.periodo, old.hora_inicio, old.hora_fim, old.prioridade,
          old.excecao_justificativa, old.motivo_cancelamento, old.created_by,
          old.equipe, old.data_fim, old.valor_servico, old.exige_conferencia, old.plano_id) then
        raise exception 'Só a Gestão pode editar a tarefa.';
      end if;
      if new.status <> old.status
         and not (old.status = 'agendada'    and new.status = 'em_execucao')
         and not (old.status = 'em_execucao' and new.status = 'concluida') then
        raise exception 'Mudança de status não permitida.';
      end if;
    end if;
  end if;

  -- Conferência e pagamento só mudam pelas funções próprias (conferir_tarefa, pagar_servico)
  if not v_sistema then
    if tg_op = 'INSERT' then
      new.conferida_em := null; new.conferida_por := null;
      new.servico_pago_em := null; new.servico_pago_por := null;
    else
      new.conferida_em := old.conferida_em; new.conferida_por := old.conferida_por;
      new.servico_pago_em := old.servico_pago_em; new.servico_pago_por := old.servico_pago_por;
      if old.servico_pago_em is not null and new.valor_servico is distinct from old.valor_servico then
        raise exception 'O serviço já foi pago; o valor não pode mudar.';
      end if;
    end if;
  end if;

  if tg_op = 'INSERT' then
    -- quem cria é sempre quem está logado
    if auth.uid() is not null and not v_sistema then
      new.created_by := public.minha_pessoa();
    end if;
    new.cancelada_em := null;
    if new.status <> 'concluida' then new.motivo_cancelamento := null; end if;
  end if;
  new.updated_at := now();

  if new.periodo <> 'horario' then
    new.hora_inicio := null; new.hora_fim := null;
  end if;

  -- Equipe: responsável + ajudantes, sem repetição
  new.equipe := coalesce(new.equipe, '{}');
  if new.pessoa_id is null and cardinality(new.equipe) > 0 then
    new.pessoa_id := new.equipe[1];
  end if;
  new.equipe := array(select distinct x from unnest(new.equipe) x
                       where x is not null and x is distinct from new.pessoa_id);
  if exists (select 1 from unnest(new.equipe) x
              where not exists (select 1 from public.pessoas p where p.id = x and p.ativo)) then
    raise exception 'Ajudante inválido ou inativo.';
  end if;

  -- Vários dias
  if new.data is null then
    new.data_fim := null;
  elsif new.data_fim is not null then
    if new.data_fim < new.data then
      raise exception 'A data final não pode ser antes da inicial.';
    elsif new.data_fim = new.data then
      new.data_fim := null;
    elsif new.data_fim - new.data > 60 then
      raise exception 'Uma tarefa pode durar no máximo 60 dias.';
    end if;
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
    new.conferida_em := null; new.conferida_por := null;
  elsif new.status = 'concluida' then
    -- já encerrada: o registro do cancelamento não muda
    new.cancelada_em := old.cancelada_em;
    new.motivo_cancelamento := old.motivo_cancelamento;
  else
    new.concluida_em := null;
    new.cancelada_em := null;
    new.motivo_cancelamento := null;
    new.conferida_em := null; new.conferida_por := null;
  end if;

  -- Conflito de agenda (responsável e cada ajudante)
  if new.pessoa_id is not null and new.data is not null and new.status <> 'concluida'
     and (tg_op = 'INSERT'
          or (new.pessoa_id, new.equipe, new.data, new.data_fim, new.periodo, new.hora_inicio, new.hora_fim, new.espaco_id)
             is distinct from
             (old.pessoa_id, old.equipe, old.data, old.data_fim, old.periodo, old.hora_inicio, old.hora_fim, old.espaco_id)) then
    foreach v_p in array array[new.pessoa_id] || new.equipe loop
      select nome, espaco_fixo into v_nome, v_base from public.pessoas where id = v_p;
      select string_agg(c.titulo || ' (' || e.curto || ')', ', ') into v_um
        from public.conflitos_tarefa(v_p, new.data, new.data_fim, new.periodo, new.hora_inicio,
                                     new.hora_fim, new.espaco_id, new.id) c
        join public.espacos e on e.id = c.espaco_id;
      if v_base is not null and v_base <> new.espaco_id then
        v_um := concat_ws(', ', v_um, 'lotação fixa em outro espaço');
      end if;
      if v_um is not null then
        v_conf := concat_ws('; ', v_conf,
                    case when cardinality(new.equipe) > 0 then v_nome || ': ' else '' end || v_um);
      end if;
    end loop;
    if v_conf is not null and coalesce(trim(new.excecao_justificativa), '') = '' then
      raise exception 'CONFLITO_AGENDA: %', v_conf using errcode = 'P0001';
    end if;
  end if;

  return new;
end $$;

create or replace function public.tarefas_depois() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_autor  text := public.nome_autor();
  v_link   text := '/tarefas/' || new.id;
  v_esp    text;
  v_quando text;
  v_p      uuid;
  v_todos  uuid[] := case when new.pessoa_id is null then '{}'::uuid[] else array[new.pessoa_id] end || new.equipe;
  v_antes  uuid[] := '{}';
  v_nomes  text;
begin
  select curto into v_esp from public.espacos where id = new.espaco_id;
  v_quando := case when new.data is null then null
                   else to_char(new.data, 'DD/MM') || coalesce(' a ' || to_char(new.data_fim, 'DD/MM'), '')
                        || ' (' || public.periodo_txt(new.periodo, new.hora_inicio, new.hora_fim) || ')' end;
  select string_agg(nome, ', ') into v_nomes from public.pessoas where id = any (v_todos);
  if tg_op = 'UPDATE' then
    v_antes := case when old.pessoa_id is null then '{}'::uuid[] else array[old.pessoa_id] end || old.equipe;
  end if;

  if tg_op = 'INSERT' then
    insert into public.historico (tarefa_id, autor, texto) values (new.id, v_autor,
      case when new.plano_id is not null then 'Manutenção preventiva gerada' else 'Demanda criada' end);
    if not public.tem_papel('gestao') and auth.uid() is not null and new.plano_id is null then
      perform public.notificar_papel('gestao',
        'Problema reportado por ' || v_autor || ': ' || new.titulo || ' (' || v_esp || ')', v_link);
    end if;
    if new.pessoa_id is not null and new.data is not null then
      insert into public.historico (tarefa_id, autor, texto)
        values (new.id, v_autor, 'Agendada para ' || v_quando || ' com ' || v_nomes);
      foreach v_p in array v_todos loop
        perform public.notificar_pessoa(v_p,
          case when v_p = new.pessoa_id then 'Você foi escalado: ' else 'Você foi escalado para ajudar: ' end
          || new.titulo || ', ' || v_esp || ', ' || v_quando, v_link);
      end loop;
    end if;
  else
    if (new.pessoa_id, new.equipe, new.data, new.data_fim, new.periodo, new.hora_inicio, new.hora_fim)
       is distinct from (old.pessoa_id, old.equipe, old.data, old.data_fim, old.periodo, old.hora_inicio, old.hora_fim) then
      insert into public.historico (tarefa_id, autor, texto) values (new.id, v_autor,
        case when new.data is null then 'Data removida'
             else 'Agendada para ' || v_quando || coalesce(' com ' || v_nomes, '') end);
      if new.pessoa_id is not null and new.data is not null then
        foreach v_p in array v_todos loop
          perform public.notificar_pessoa(v_p,
            case when v_p = new.pessoa_id then 'Você foi escalado: ' else 'Você foi escalado para ajudar: ' end
            || new.titulo || ', ' || v_esp || ', ' || v_quando, v_link);
        end loop;
      end if;
      foreach v_p in array array(select unnest(v_antes) except select unnest(v_todos)) loop
        perform public.notificar_pessoa(v_p,
          'Você não está mais escalado em: ' || new.titulo || ' (' || v_esp || ')', null);
      end loop;
    end if;
    if new.excecao_justificativa is distinct from old.excecao_justificativa
       and coalesce(trim(new.excecao_justificativa), '') <> '' then
      insert into public.historico (tarefa_id, autor, texto)
        values (new.id, v_autor, 'Exceção de agenda autorizada: ' || new.excecao_justificativa);
    end if;
    if new.valor_servico is distinct from old.valor_servico then
      insert into public.historico (tarefa_id, autor, texto) values (new.id, v_autor,
        case when new.valor_servico is null then 'Valor do serviço removido'
             else 'Valor do serviço: ' || public.brl(new.valor_servico) end);
    end if;
    if new.status <> old.status then
      if new.status = 'em_execucao' then
        insert into public.historico (tarefa_id, autor, texto) values (new.id, v_autor, 'Iniciada');
        perform public.notificar_papel('gestao', v_autor || ' iniciou "' || new.titulo || '" (' || v_esp || ')', v_link);
      elsif new.status = 'concluida' and new.cancelada_em is not null then
        insert into public.historico (tarefa_id, autor, texto)
          values (new.id, v_autor, 'Tarefa cancelada: ' || new.motivo_cancelamento);
        foreach v_p in array v_todos loop
          perform public.notificar_pessoa(v_p,
            'Tarefa cancelada: ' || new.titulo || ' (' || v_esp || ')', v_link);
        end loop;
        -- Pedidos ainda não comprados são cancelados; o que já foi comprado segue até chegar
        perform set_config('app.sistema', '1', true);
        perform set_config('app.cancelando', '1', true);
        update public.compras set status = 'recusada', obs_financeiro = coalesce(obs_financeiro || ' · ', '') || 'Tarefa cancelada'
         where tarefa_id = new.id and status in ('solicitada','conselho','aprovada');
        perform set_config('app.cancelando', '', true);
        perform set_config('app.sistema', '', true);
      elsif new.status = 'concluida' then
        insert into public.historico (tarefa_id, autor, texto) values (new.id, v_autor, 'Concluída');
        perform public.notificar_papel('gestao', 'Concluída: "' || new.titulo || '" (' || v_esp || ')'
          || case when new.exige_conferencia then '. Falta conferir o serviço.' else '' end, v_link);
        if new.valor_servico is not null and new.servico_pago_em is null and not new.exige_conferencia then
          perform public.notificar_papel('financeiro', 'Serviço a pagar: ' || public.brl(new.valor_servico)
            || ' · ' || new.titulo || ' (' || v_esp || ')', '/compras');
        end if;
      elsif old.status = 'aguardando_material' then
        insert into public.historico (tarefa_id, autor, texto) values (new.id, 'Sistema', 'Tarefa liberada: material disponível');
      end if;
    end if;
  end if;
  return null;
end $$;

-- ---------------------------------------------------------------------
-- 4. Ajudantes enxergam e atualizam a tarefa e o material dela
-- ---------------------------------------------------------------------
drop policy tarefas_ler on public.tarefas;
create policy tarefas_ler on public.tarefas for select to authenticated
  using (public.eh_equipe_adm() or pessoa_id = public.minha_pessoa()
         or public.minha_pessoa() = any (equipe) or created_by = public.minha_pessoa());
drop policy tarefas_alterar on public.tarefas;
create policy tarefas_alterar on public.tarefas for update to authenticated
  using (public.tem_papel('gestao') or pessoa_id = public.minha_pessoa() or public.minha_pessoa() = any (equipe));
drop policy compras_ler on public.compras;
create policy compras_ler on public.compras for select to authenticated
  using (public.eh_equipe_adm()
         or solicitante_id = public.minha_pessoa()
         or status in ('comprada','recebida')
         or exists (select 1 from public.tarefas t where t.id = tarefa_id
                     and (t.pessoa_id = public.minha_pessoa() or public.minha_pessoa() = any (t.equipe))));

-- Ajudantes também confirmam a retirada do material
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
                                 where t.id = new.tarefa_id and (t.pessoa_id = public.minha_pessoa() or public.minha_pessoa() = any (t.equipe)))) then
          raise exception 'Só a Secretaria ou quem está na tarefa confirmam a retirada.';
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

-- ---------------------------------------------------------------------
-- 5. "Não consegui fazer": volta para a Gestão reagendar
-- ---------------------------------------------------------------------
create function public.nao_consegui(p_tarefa uuid, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t     public.tarefas;
  v_eu  uuid := public.minha_pessoa();
  v_esp text;
begin
  select * into t from public.tarefas where id = p_tarefa for update;
  if not found then raise exception 'Tarefa não encontrada.'; end if;
  if v_eu is null or not (t.pessoa_id = v_eu or v_eu = any (t.equipe) or public.tem_papel('gestao')) then
    raise exception 'Só quem está escalado pode informar isso.';
  end if;
  if t.status not in ('agendada','em_execucao','aguardando_material') or t.data is null then
    raise exception 'Esta tarefa não está agendada.';
  end if;
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Conte o que impediu o serviço.';
  end if;

  insert into public.historico (tarefa_id, autor, texto)
    values (p_tarefa, public.nome_autor(), 'Não consegui fazer: ' || trim(p_motivo));
  perform set_config('app.sistema', '1', true);
  update public.tarefas set status = 'a_agendar', data = null, data_fim = null where id = p_tarefa;
  perform set_config('app.sistema', '', true);

  select curto into v_esp from public.espacos where id = t.espaco_id;
  perform public.notificar_papel('gestao',
    public.nome_autor() || ' não conseguiu fazer "' || t.titulo || '" (' || v_esp || '): ' || trim(p_motivo),
    '/tarefas/' || p_tarefa);
end $$;

-- ---------------------------------------------------------------------
-- 6. Conferência do serviço pela Gestão
-- ---------------------------------------------------------------------
create function public.conferir_tarefa(p_tarefa uuid, p_ok boolean, p_obs text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t     public.tarefas;
  v_esp text;
  v_p   uuid;
begin
  if not public.tem_papel('gestao') then raise exception 'Só a Gestão confere serviços.'; end if;
  select * into t from public.tarefas where id = p_tarefa for update;
  if not found then raise exception 'Tarefa não encontrada.'; end if;
  if t.status <> 'concluida' or t.cancelada_em is not null then
    raise exception 'A tarefa ainda não foi concluída.';
  end if;
  if not t.exige_conferencia then raise exception 'Esta tarefa não pede conferência.'; end if;
  if t.conferida_em is not null then raise exception 'Este serviço já foi conferido.'; end if;
  select curto into v_esp from public.espacos where id = t.espaco_id;

  if p_ok then
    perform set_config('app.sistema', '1', true);
    update public.tarefas set conferida_em = now(), conferida_por = public.minha_pessoa() where id = p_tarefa;
    perform set_config('app.sistema', '', true);
    insert into public.historico (tarefa_id, autor, texto) values (p_tarefa, public.nome_autor(),
      'Serviço conferido e aprovado' || coalesce(': ' || nullif(trim(p_obs), ''), ''));
    if t.valor_servico is not null and t.servico_pago_em is null then
      perform public.notificar_papel('financeiro', 'Serviço a pagar: ' || public.brl(t.valor_servico)
        || ' · ' || t.titulo || ' (' || v_esp || ')', '/compras');
    end if;
  else
    if coalesce(trim(p_obs), '') = '' then raise exception 'Descreva o que precisa ser ajustado.'; end if;
    insert into public.historico (tarefa_id, autor, texto) values (p_tarefa, public.nome_autor(),
      'Conferência: precisa de ajuste. ' || trim(p_obs));
    perform set_config('app.sistema', '1', true);
    update public.tarefas set status = 'a_agendar', data = null, data_fim = null where id = p_tarefa;
    perform set_config('app.sistema', '', true);
    foreach v_p in array case when t.pessoa_id is null then '{}'::uuid[] else array[t.pessoa_id] end || t.equipe loop
      perform public.notificar_pessoa(v_p,
        'A Gestão pediu ajuste em "' || t.titulo || '" (' || v_esp || '): ' || trim(p_obs), '/tarefas/' || p_tarefa);
    end loop;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 7. Pagamento da mão de obra
-- ---------------------------------------------------------------------
create function public.pagar_servico(p_tarefa uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t public.tarefas;
begin
  if not (public.tem_papel('financeiro') or public.tem_papel('gestao')) then
    raise exception 'Só o Financeiro registra pagamentos.';
  end if;
  select * into t from public.tarefas where id = p_tarefa for update;
  if not found then raise exception 'Tarefa não encontrada.'; end if;
  if t.status <> 'concluida' or t.cancelada_em is not null then
    raise exception 'O serviço ainda não foi concluído.';
  end if;
  if t.valor_servico is null then raise exception 'Esta tarefa não tem valor de serviço.'; end if;
  if t.servico_pago_em is not null then raise exception 'Este serviço já foi pago.'; end if;
  if t.exige_conferencia and t.conferida_em is null then
    raise exception 'A Gestão ainda não conferiu este serviço.';
  end if;

  perform set_config('app.sistema', '1', true);
  update public.tarefas set servico_pago_em = now(), servico_pago_por = public.minha_pessoa() where id = p_tarefa;
  perform set_config('app.sistema', '', true);
  insert into public.historico (tarefa_id, autor, texto)
    values (p_tarefa, public.nome_autor(), 'Serviço pago: ' || public.brl(t.valor_servico));
  if t.pessoa_id is not null then
    perform public.notificar_pessoa(t.pessoa_id,
      'Pagamento registrado: ' || public.brl(t.valor_servico) || ' · ' || t.titulo, '/tarefas/' || p_tarefa);
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 8. Manutenção preventiva: gera a próxima tarefa de cada plano
-- ---------------------------------------------------------------------
create function public.gerar_preventivas() returns int
language plpgsql security definer set search_path = '' as $$
declare
  p        public.planos_manutencao;
  v_hoje   date := (now() at time zone 'America/Recife')::date;
  v_data   date;
  v_prox   date;
  v_pessoa uuid;
  v_motivo text;
  v_id     uuid;
  v_esp    text;
  v_n      int := 0;
begin
  if auth.uid() is not null and not public.tem_papel('gestao') then
    raise exception 'Só a Gestão gera manutenções preventivas.';
  end if;

  for p in select * from public.planos_manutencao
            where ativo and proxima - antecedencia_dias <= v_hoje
            order by proxima for update loop
    -- a anterior ainda não terminou: espera
    continue when exists (select 1 from public.tarefas where plano_id = p.id and status <> 'concluida');

    v_data := greatest(p.proxima, v_hoje);
    v_pessoa := p.pessoa_id;
    v_motivo := null;
    if v_pessoa is not null then
      if not exists (select 1 from public.pessoas where id = v_pessoa and ativo) then
        v_motivo := 'profissional inativo';
      elsif exists (select 1 from public.pessoas where id = v_pessoa
                       and espaco_fixo is not null and espaco_fixo <> p.espaco_id)
         or exists (select 1 from public.conflitos_tarefa(v_pessoa, v_data, null, p.periodo, null, null, p.espaco_id)) then
        v_motivo := 'conflito de agenda';
      end if;
      if v_motivo is not null then v_pessoa := null; end if;
    end if;

    perform set_config('app.sistema', '1', true);
    insert into public.tarefas (titulo, descricao, espaco_id, especialidade, prioridade, pessoa_id, data, periodo,
                                valor_servico, exige_conferencia, plano_id)
      values (p.titulo, p.descricao, p.espaco_id, p.especialidade, 'media', v_pessoa,
              case when v_pessoa is not null then v_data end, p.periodo,
              p.valor_servico, p.exige_conferencia, p.id)
      returning id into v_id;
    perform set_config('app.sistema', '', true);

    insert into public.historico (tarefa_id, autor, texto) values (v_id, 'Sistema',
      'Prevista para ' || to_char(p.proxima, 'DD/MM/YYYY') || ' (a cada ' || p.intervalo_meses
      || case when p.intervalo_meses = 1 then ' mês)' else ' meses)' end
      || coalesce('. Sem profissional: ' || v_motivo, ''));

    v_prox := p.proxima;
    loop
      v_prox := (v_prox + make_interval(months => p.intervalo_meses))::date;
      exit when v_prox > v_hoje;
    end loop;
    update public.planos_manutencao set proxima = v_prox, ultima_gerada = v_hoje where id = p.id;

    select curto into v_esp from public.espacos where id = p.espaco_id;
    perform public.notificar_papel('gestao',
      'Preventiva gerada: ' || p.titulo || ' (' || v_esp || '), ' || to_char(v_data, 'DD/MM')
      || case when v_pessoa is null then '. Falta escalar' || coalesce(' (' || v_motivo || ')', '') else '' end,
      '/tarefas/' || v_id);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

revoke all on function public.nao_consegui(uuid, text) from public, anon;
revoke all on function public.conferir_tarefa(uuid, boolean, text) from public, anon;
revoke all on function public.pagar_servico(uuid) from public, anon;
revoke all on function public.gerar_preventivas() from public, anon;
grant execute on function public.nao_consegui(uuid, text) to authenticated;
grant execute on function public.conferir_tarefa(uuid, boolean, text) to authenticated;
grant execute on function public.pagar_servico(uuid) to authenticated;
grant execute on function public.gerar_preventivas() to authenticated;

-- Todo dia às 6h (Recife)
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('gerar-preventivas', '0 9 * * *', 'select public.gerar_preventivas()');
