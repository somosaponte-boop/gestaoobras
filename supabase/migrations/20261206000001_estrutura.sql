-- =====================================================================
-- Gestão de Obras e Manutenção · A Ponte
-- Estrutura inicial: cadastros, projetos, tarefas, compras, histórico,
-- notificações, login por código. Regras de negócio ficam no banco.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Cadastros
-- ---------------------------------------------------------------------
create table public.espacos (
  id         text primary key,
  nome       text not null,
  curto      text not null,
  cor        text not null,
  bairro     text,
  grupo_rua  text not null,           -- espaços da mesma rua compartilham o grupo
  ordem      int  not null default 0
);

create table public.especialidades (
  id    text primary key,
  nome  text not null,
  ordem int  not null default 0
);

create table public.pessoas (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid unique references auth.users on delete set null,
  nome          text not null,
  whatsapp      text,
  especialidade text references public.especialidades,
  vinculo       text not null default 'interno'
                check (vinculo in ('interno','prestador','externo')),
  empresa       text,
  espaco_fixo   text references public.espacos,
  papeis        text[] not null default '{profissional}'
                check (papeis <@ array['gestao','financeiro','secretaria','profissional']),
  ativo         boolean not null default true,
  created_at    timestamptz not null default now()
);

create table public.config (
  id               int primary key default 1 check (id = 1),
  limite_conselho  numeric(12,2) not null default 5000,
  whatsapp_ativo   boolean not null default false
);

create table public.locais_guarda (
  id        bigint generated always as identity primary key,
  nome      text not null,
  espaco_id text references public.espacos,
  ativo     boolean not null default true,
  ordem     int not null default 0
);

create table public.cultos (
  id          bigint generated always as identity primary key,
  nome        text not null,
  dia_semana  int  not null check (dia_semana between 0 and 6),  -- 0 = domingo
  periodo     text not null check (periodo in ('manha','tarde','noite','integral','horario')),
  hora_inicio time,
  hora_fim    time,
  espacos     text[] not null
);

-- Preenchida no futuro pelo sistema de eventos
create table public.eventos (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null,
  data        date not null,
  hora_inicio time not null,
  hora_fim    time not null,
  espacos     text[] not null,
  origem      text not null default 'manual'
);

-- ---------------------------------------------------------------------
-- Operação
-- ---------------------------------------------------------------------
create table public.projetos (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null,
  espaco_id      text not null references public.espacos,
  descricao      text,
  orcamento      numeric(12,2),
  prazo          date,
  responsavel_id uuid references public.pessoas,
  status         text not null default 'andamento'
                 check (status in ('planejamento','andamento','pausado','concluido')),
  created_at     timestamptz not null default now()
);

create table public.tarefas (
  id                    uuid primary key default gen_random_uuid(),
  projeto_id            uuid references public.projetos on delete set null,
  espaco_id             text not null references public.espacos,
  especialidade         text not null references public.especialidades,
  titulo                text not null,
  descricao             text,
  prioridade            text not null default 'media' check (prioridade in ('alta','media','baixa')),
  pessoa_id             uuid references public.pessoas,
  data                  date,
  periodo               text not null default 'manha'
                        check (periodo in ('manha','tarde','noite','integral','horario')),
  hora_inicio           time,
  hora_fim              time,
  status                text not null default 'a_agendar'
                        check (status in ('a_agendar','aguardando_material','agendada','em_execucao','concluida')),
  excecao_justificativa text,
  created_by            uuid references public.pessoas,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  concluida_em          timestamptz,
  constraint horario_valido check (
    periodo <> 'horario' or (hora_inicio is not null and hora_fim is not null and hora_fim > hora_inicio)
  )
);
create index on public.tarefas (pessoa_id, data);
create index on public.tarefas (espaco_id, data);
create index on public.tarefas (projeto_id);

create table public.compras (
  id               uuid primary key default gen_random_uuid(),
  tarefa_id        uuid not null references public.tarefas on delete cascade,
  solicitante_id   uuid references public.pessoas,
  itens            text not null,
  valor_estimado   numeric(12,2),
  valor            numeric(12,2),           -- cotado / pago
  urgente          boolean not null default false,
  status           text not null default 'solicitada'
                   check (status in ('solicitada','conselho','aprovada','comprada','recebida','entregue','recusada')),
  obs_financeiro   text,
  via_conselho     boolean not null default false,
  decisao_conselho text check (decisao_conselho in ('aprovado','recusado')),
  data_reuniao     date,
  ata              text,
  fornecedor       text,
  previsao         date,
  comprado_em      timestamptz,
  local_guarda     text,
  recebido_por     text,
  recebido_em      timestamptz,
  retirado_em      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index on public.compras (tarefa_id);
create index on public.compras (status);

create table public.historico (
  id         bigint generated always as identity primary key,
  tarefa_id  uuid references public.tarefas on delete cascade,
  compra_id  uuid references public.compras on delete cascade,
  autor      text not null default 'Sistema',
  texto      text not null,
  created_at timestamptz not null default now()
);
create index on public.historico (tarefa_id, created_at);

create table public.anexos (
  id         uuid primary key default gen_random_uuid(),
  tarefa_id  uuid references public.tarefas on delete cascade,
  compra_id  uuid references public.compras on delete cascade,
  path       text not null,
  tipo       text not null default 'foto',
  autor_id   uuid references public.pessoas,
  created_at timestamptz not null default now()
);

create table public.notificacoes (
  id         bigint generated always as identity primary key,
  pessoa_id  uuid not null references public.pessoas on delete cascade,
  texto      text not null,
  link       text,
  lida       boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.notificacoes (pessoa_id, lida, created_at desc);

-- Login por nome + código (sem senha). Só acessível pelas funções do servidor.
create table public.codigos_login (
  pessoa_id      uuid primary key references public.pessoas on delete cascade,
  codigo_hash    text not null,
  codigo_visivel text,                 -- só enquanto o WhatsApp não estiver ativo
  expira_em      timestamptz not null,
  tentativas     int not null default 0,
  enviado_em     timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Funções auxiliares
-- ---------------------------------------------------------------------
create function public.minha_pessoa() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.pessoas where user_id = auth.uid() and ativo
$$;

create function public.tem_papel(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pessoas
                 where user_id = auth.uid() and ativo and p = any (papeis))
$$;

-- Gestão, Financeiro ou Secretaria: enxergam a operação inteira
create function public.eh_equipe_adm() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pessoas
                 where user_id = auth.uid() and ativo
                   and papeis && array['gestao','financeiro','secretaria'])
$$;

create function public.nome_autor() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select nome from public.pessoas where user_id = auth.uid()), 'Sistema')
$$;

-- Faixa de minutos do dia: manhã 07–12, tarde 12–18, noite 18–23
create function public.faixa(per text, ini time, fim time) returns int4range
language sql immutable set search_path = '' as $$
  select case per
    when 'manha'    then int4range(420, 720)
    when 'tarde'    then int4range(720, 1080)
    when 'noite'    then int4range(1080, 1380)
    when 'integral' then int4range(420, 1380)
    else int4range((extract(hour from ini) * 60 + extract(minute from ini))::int,
                   (extract(hour from fim) * 60 + extract(minute from fim))::int)
  end
$$;

create function public.periodo_txt(per text, ini time, fim time) returns text
language sql immutable set search_path = '' as $$
  select case per
    when 'manha' then 'manhã' when 'tarde' then 'tarde' when 'noite' then 'noite'
    when 'integral' then 'dia todo'
    else to_char(ini, 'HH24:MI') || '–' || to_char(fim, 'HH24:MI')
  end
$$;

-- Tarefas que impedem escalar a pessoa nesse dia/horário/espaço.
-- Regra: ruas diferentes no mesmo dia = bloqueio; mesma rua, outro espaço,
-- horário sobreposto = bloqueio; mesma rua em horários diferentes = permitido.
create function public.conflitos_tarefa(
  p_pessoa uuid, p_data date, p_periodo text, p_ini time, p_fim time,
  p_espaco text, p_ignorar uuid default null)
returns table (tarefa_id uuid, titulo text, espaco_id text, tipo text)
language sql stable security definer set search_path = '' as $$
  select t.id, t.titulo, t.espaco_id,
         case when e1.grupo_rua <> e2.grupo_rua then 'endereco' else 'horario' end
  from public.tarefas t
  join public.espacos e1 on e1.id = t.espaco_id
  join public.espacos e2 on e2.id = p_espaco
  where t.pessoa_id = p_pessoa
    and t.data = p_data
    and t.status <> 'concluida'
    and t.id is distinct from p_ignorar
    and t.espaco_id <> p_espaco
    and (e1.grupo_rua <> e2.grupo_rua
         or public.faixa(t.periodo, t.hora_inicio, t.hora_fim) && public.faixa(p_periodo, p_ini, p_fim))
$$;

create function public.notificar_pessoa(p uuid, texto text, link text default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.notificacoes (pessoa_id, texto, link)
  select id, texto, link from public.pessoas where id = p and ativo
$$;

create function public.notificar_papel(papel text, texto text, link text default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.notificacoes (pessoa_id, texto, link)
  select id, texto, link from public.pessoas where ativo and papel = any (papeis)
$$;

-- Ajustes feitos pelo próprio sistema (não pelo usuário) pulam as checagens de permissão
create function public.modo_sistema() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(current_setting('app.sistema', true), '') = '1'
$$;

-- ---------------------------------------------------------------------
-- Tarefas: permissões, status derivado e conflito de agenda
-- ---------------------------------------------------------------------
create function public.tarefas_antes() returns trigger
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
          new.data, new.periodo, new.hora_inicio, new.hora_fim, new.prioridade)
         is distinct from
         (old.titulo, old.descricao, old.espaco_id, old.especialidade, old.projeto_id, old.pessoa_id,
          old.data, old.periodo, old.hora_inicio, old.hora_fim, old.prioridade) then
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
    new.created_by := coalesce(new.created_by, public.minha_pessoa());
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
  elsif new.status <> 'concluida' then
    new.concluida_em := null;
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

create trigger tarefas_antes before insert or update on public.tarefas
for each row execute function public.tarefas_antes();

create function public.tarefas_depois() returns trigger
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

create trigger tarefas_depois after insert or update on public.tarefas
for each row execute function public.tarefas_depois();

-- Reavalia o status da tarefa a partir das compras (chamado pelo sistema)
create function public.reavaliar_tarefa(p_tarefa uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('app.sistema', '1', true);
  update public.tarefas set updated_at = now() where id = p_tarefa;
  perform set_config('app.sistema', '', true);
end $$;

-- ---------------------------------------------------------------------
-- Compras: fluxo, conselho e permissões
-- ---------------------------------------------------------------------
create function public.compras_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_fin    boolean := public.tem_papel('financeiro') or public.tem_papel('gestao');
  v_sec    boolean := public.tem_papel('secretaria') or public.tem_papel('gestao');
  v_adm    boolean := public.eh_equipe_adm();
  v_limite numeric;
begin
  if tg_op = 'INSERT' then
    new.solicitante_id := coalesce(new.solicitante_id, public.minha_pessoa());
    new.status := 'solicitada';
    new.via_conselho := false;
    return new;
  end if;

  new.updated_at := now();
  if public.modo_sistema() or auth.uid() is null then return new; end if;

  -- Quem não é da equipe administrativa só pode registrar chegada e retirada
  if not v_adm and (new.itens, new.valor_estimado, new.valor, new.urgente, new.obs_financeiro,
                    new.fornecedor, new.previsao, new.decisao_conselho, new.data_reuniao, new.ata, new.tarefa_id)
                   is distinct from
                   (old.itens, old.valor_estimado, old.valor, old.urgente, old.obs_financeiro,
                    old.fornecedor, old.previsao, old.decisao_conselho, old.data_reuniao, old.ata, old.tarefa_id) then
    raise exception 'Sem permissão para alterar este pedido.';
  end if;

  if new.status is distinct from old.status then
    case
      when old.status = 'solicitada' and new.status in ('aprovada','recusada') then
        if not v_fin then raise exception 'Só o Financeiro analisa pedidos.'; end if;
        if new.status = 'aprovada' then
          select limite_conselho into v_limite from public.config where id = 1;
          if coalesce(new.valor, new.valor_estimado, 0) >= v_limite then
            new.status := 'conselho';
            new.via_conselho := true;
          end if;
        end if;
      when old.status = 'conselho' and new.status in ('aprovada','recusada') then
        if not v_sec then raise exception 'Só a Secretaria registra a decisão do conselho.'; end if;
        if new.data_reuniao is null then raise exception 'Informe a data da reunião.'; end if;
        new.decisao_conselho := case when new.status = 'aprovada' then 'aprovado' else 'recusado' end;
      when old.status = 'aprovada' and new.status = 'comprada' then
        if not v_fin then raise exception 'Só o Financeiro registra a compra.'; end if;
        if new.previsao is null then raise exception 'Informe a previsão de chegada.'; end if;
        new.comprado_em := now();
      when old.status = 'comprada' and new.status = 'recebida' then
        if coalesce(trim(new.local_guarda), '') = '' then raise exception 'Informe onde o material foi guardado.'; end if;
        new.recebido_em := now();
        new.recebido_por := coalesce(nullif(trim(new.recebido_por), ''), public.nome_autor());
      when old.status = 'recebida' and new.status = 'entregue' then
        new.retirado_em := now();
      else
        raise exception 'Mudança de status do pedido não permitida (% → %).', old.status, new.status;
    end case;
  elsif not v_adm then
    raise exception 'Sem permissão para alterar este pedido.';
  end if;
  return new;
end $$;

create trigger compras_antes before insert or update on public.compras
for each row execute function public.compras_antes();

create function public.compras_depois() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_autor  text := public.nome_autor();
  v_tarefa record;
  v_esp    text;
  v_link   text := '/tarefas/' || new.tarefa_id;
  v_valor  text := coalesce('R$ ' || to_char(coalesce(new.valor, new.valor_estimado), 'FM999G999G990D00'), '');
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

create trigger compras_depois after insert or update on public.compras
for each row execute function public.compras_depois();

-- Concluir a tarefa dá baixa no material que estava guardado
create function public.concluir_baixa_material() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'concluida' and old.status <> 'concluida' then
    perform set_config('app.sistema', '1', true);
    update public.compras set status = 'entregue', retirado_em = now()
      where tarefa_id = new.id and status = 'recebida';
    perform set_config('app.sistema', '', true);
  end if;
  return null;
end $$;

create trigger concluir_baixa_material after update of status on public.tarefas
for each row execute function public.concluir_baixa_material();

-- ---------------------------------------------------------------------
-- Painel da Gestão: códigos de acesso aguardando entrega manual
-- ---------------------------------------------------------------------
create function public.codigos_pendentes()
returns table (pessoa_id uuid, nome text, whatsapp text, codigo text, expira_em timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nome, p.whatsapp, c.codigo_visivel, c.expira_em
  from public.codigos_login c join public.pessoas p on p.id = c.pessoa_id
  where public.tem_papel('gestao') and c.codigo_visivel is not null and c.expira_em > now()
  order by c.enviado_em desc
$$;

-- ---------------------------------------------------------------------
-- Segurança (RLS)
-- ---------------------------------------------------------------------
alter table public.espacos        enable row level security;
alter table public.especialidades enable row level security;
alter table public.pessoas        enable row level security;
alter table public.config         enable row level security;
alter table public.locais_guarda  enable row level security;
alter table public.cultos         enable row level security;
alter table public.eventos        enable row level security;
alter table public.projetos       enable row level security;
alter table public.tarefas        enable row level security;
alter table public.compras        enable row level security;
alter table public.historico      enable row level security;
alter table public.anexos         enable row level security;
alter table public.notificacoes   enable row level security;
alter table public.codigos_login  enable row level security;

-- Cadastros: todos leem, Gestão altera
do $$
declare t text;
begin
  foreach t in array array['espacos','especialidades','pessoas','config','locais_guarda','cultos','eventos','projetos'] loop
    execute format('create policy %1$I_ler on public.%1$I for select to authenticated using (true)', t);
    execute format('create policy %1$I_gestao on public.%1$I for all to authenticated
                    using (public.tem_papel(''gestao'')) with check (public.tem_papel(''gestao''))', t);
  end loop;
end $$;

-- Tarefas
create policy tarefas_ler on public.tarefas for select to authenticated
  using (public.eh_equipe_adm() or pessoa_id = public.minha_pessoa() or created_by = public.minha_pessoa());
create policy tarefas_criar on public.tarefas for insert to authenticated
  with check (true);                                   -- regras finas no gatilho
create policy tarefas_alterar on public.tarefas for update to authenticated
  using (public.tem_papel('gestao') or pessoa_id = public.minha_pessoa());
create policy tarefas_apagar on public.tarefas for delete to authenticated
  using (public.tem_papel('gestao'));

-- Compras (qualquer um vê o que está "a caminho", para poder registrar a chegada)
create policy compras_ler on public.compras for select to authenticated
  using (public.eh_equipe_adm()
         or solicitante_id = public.minha_pessoa()
         or status in ('comprada','recebida')
         or exists (select 1 from public.tarefas t where t.id = tarefa_id and t.pessoa_id = public.minha_pessoa()));
create policy compras_criar on public.compras for insert to authenticated
  with check (exists (select 1 from public.tarefas t where t.id = tarefa_id));
create policy compras_alterar on public.compras for update to authenticated
  using (true);                                        -- transições validadas no gatilho
create policy compras_apagar on public.compras for delete to authenticated
  using (public.tem_papel('gestao'));

-- Histórico e anexos acompanham a visibilidade da tarefa
create policy historico_ler on public.historico for select to authenticated
  using (exists (select 1 from public.tarefas t where t.id = tarefa_id));
create policy anexos_ler on public.anexos for select to authenticated
  using (exists (select 1 from public.tarefas t where t.id = tarefa_id)
         or exists (select 1 from public.compras c where c.id = compra_id));
create policy anexos_criar on public.anexos for insert to authenticated
  with check (autor_id = public.minha_pessoa());

-- Notificações: cada um vê e marca as suas
create policy notificacoes_ler on public.notificacoes for select to authenticated
  using (pessoa_id = public.minha_pessoa());
create policy notificacoes_marcar on public.notificacoes for update to authenticated
  using (pessoa_id = public.minha_pessoa()) with check (pessoa_id = public.minha_pessoa());

-- codigos_login: sem políticas (somente funções do servidor)

-- Funções internas não ficam expostas a visitantes
revoke execute on all functions in schema public from public, anon;
grant execute on function public.conflitos_tarefa(uuid, date, text, time, time, text, uuid) to authenticated;
grant execute on function public.codigos_pendentes() to authenticated;
grant execute on function public.minha_pessoa() to authenticated;
grant execute on function public.tem_papel(text) to authenticated;
grant execute on function public.eh_equipe_adm() to authenticated;
grant execute on function public.faixa(text, time, time) to authenticated;
revoke execute on function public.notificar_pessoa(uuid, text, text) from authenticated;
revoke execute on function public.notificar_papel(text, text, text) from authenticated;
revoke execute on function public.reavaliar_tarefa(uuid) from authenticated;
alter default privileges in schema public revoke execute on functions from public, anon;

-- ---------------------------------------------------------------------
-- Fotos (antes/depois, notas fiscais)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('anexos', 'anexos', false)
on conflict (id) do nothing;

create policy anexos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos');
create policy anexos_download on storage.objects for select to authenticated
  using (bucket_id = 'anexos');

-- ---------------------------------------------------------------------
-- Tempo real (agenda e avisos atualizam sozinhos)
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.tarefas, public.compras, public.notificacoes;
