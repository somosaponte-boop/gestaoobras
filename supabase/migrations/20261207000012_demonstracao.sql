-- Demonstração para os decisores da igreja: dados fictícios e entrada "como" cada pessoa.
-- Fica na própria produção enquanto o sistema não é lançado. Antes do lançamento:
--   select public.demo_encerrar();   -- apaga tudo da demonstração e devolve os cadastros reais
-- Com config.modo_demo desligado, nada daqui funciona (nem a entrada sem código).

alter table public.config add column modo_demo boolean not null default false;
alter table public.pessoas add column perfil_demo text;           -- o que a pessoa faz (tela de entrada da demonstração)
alter table public.pessoas add column demo boolean not null default false;  -- criada só para a demonstração

-- Como estavam as pessoas reais antes da demonstração (para devolver no fim)
create table public.demo_backup_pessoas (
  id uuid primary key, papeis text[], especialidade text, vinculo text, espaco_fixo text,
  ativo boolean, empresa text, onboarding_em timestamptz, whatsapp text
);
alter table public.demo_backup_pessoas enable row level security;   -- ninguém lê pela API

create schema if not exists demo;
revoke all on schema demo from public, anon, authenticated;

-- ---------------------------------------------------------------------------------
-- Ajudas do gerador (só o próprio banco usa)
create function demo.quando(dia int, hora int default 9) returns timestamptz language sql as $$
  select ((current_date + dia)::timestamp + make_interval(hours => hora)) at time zone 'America/Recife' $$;
create function demo.nome(p uuid) returns text language sql as $$ select nome from public.pessoas where id = p $$;
create function demo.hist(t uuid, c uuid, autor text, texto text, em timestamptz) returns void language sql as $$
  insert into public.historico (tarefa_id, compra_id, autor, texto, created_at) values (t, c, coalesce(autor, 'Sistema'), texto, em) $$;
create function demo.aviso(p uuid, texto text, link text, horas int, lida boolean default false) returns void language sql as $$
  insert into public.notificacoes (pessoa_id, texto, link, lida, created_at) values (p, texto, link, lida, now() - make_interval(hours => horas)) $$;

create function demo.periodo(p text) returns text language sql as $$
  select case p when 'manha' then 'manhã' when 'tarde' then 'tarde' when 'noite' then 'noite' when 'integral' then 'dia todo' else 'horário marcado' end $$;

-- Cria uma tarefa já no estado desejado, com o histórico coerente
create function demo.tarefa(
  p_esp text, p_espec text, p_titulo text, p_pessoa uuid default null, p_dia int default null, p_dias int default 1,
  p_periodo text default 'manha', p_status text default null, p_equipe uuid[] default '{}', p_projeto uuid default null,
  p_por uuid default null, p_criada int default -7, p_prio text default 'media', p_desc text default null,
  p_valor numeric default null, p_conferir boolean default false, p_conferida boolean default false, p_pago boolean default false,
  p_plano uuid default null, p_ini time default null, p_fim time default null, p_motivo text default null, p_pagador uuid default null
) returns uuid language plpgsql as $$
declare
  v uuid := gen_random_uuid();
  v_status text := coalesce(p_status, case when p_pessoa is not null and p_dia is not null then 'agendada' else 'a_agendar' end);
  v_data date := case when p_dia is null then null else current_date + p_dia end;
  v_fim date := case when p_dia is null or p_dias <= 1 then null else current_date + p_dia + p_dias - 1 end;
  v_criada timestamptz := demo.quando(least(p_criada, coalesce(p_dia, 0) - 1), 10) - make_interval(mins => (random() * 300)::int);
  v_concl timestamptz;
  v_autor text := coalesce(demo.nome(p_por), 'Wanderley');
begin
  if v_status = 'concluida' then v_concl := demo.quando(coalesce(p_dia, 0) + greatest(p_dias, 1) - 1, 16) + make_interval(mins => (random() * 90)::int); end if;
  insert into public.tarefas (id, espaco_id, especialidade, titulo, descricao, prioridade, pessoa_id, equipe, data, data_fim, periodo,
                              hora_inicio, hora_fim, status, projeto_id, created_by, created_at, updated_at, concluida_em,
                              cancelada_em, motivo_cancelamento, valor_servico, exige_conferencia, conferida_em, conferida_por,
                              servico_pago_em, servico_pago_por, plano_id)
  values (v, p_esp, p_espec, p_titulo, p_desc, p_prio, p_pessoa, p_equipe, v_data, v_fim, case when p_ini is null then p_periodo else 'horario' end,
          p_ini, p_fim, v_status, p_projeto, coalesce(p_por, (select id from public.pessoas where nome = 'Wanderley' limit 1)), v_criada,
          coalesce(v_concl, now()), v_concl, case when p_motivo is not null then v_concl end, p_motivo, p_valor, p_conferir,
          case when p_conferida then v_concl + interval '1 day' end,
          case when p_conferida then (select id from public.pessoas where nome = 'Wanderley' limit 1) end,
          case when p_pago then v_concl + interval '3 days' end, case when p_pago then p_pagador end, p_plano);

  perform demo.hist(v, null, case when p_plano is not null then 'Sistema' else v_autor end,
                    case when p_plano is not null then 'Preventiva gerada pelo plano' else 'Demanda criada' end, v_criada);
  if p_pessoa is not null and v_data is not null then
    perform demo.hist(v, null, 'Wanderley', 'Agendada para ' || to_char(v_data, 'DD/MM') || ' (' || demo.periodo(p_periodo) || ') com ' || demo.nome(p_pessoa)
                      || case when cardinality(p_equipe) > 0 then ' e ' || (select string_agg(nome, ', ') from public.pessoas where id = any (p_equipe)) else '' end,
                      v_criada + interval '2 hours');
  end if;
  if v_status in ('em_execucao', 'concluida') and p_motivo is null then
    perform demo.hist(v, null, demo.nome(p_pessoa), 'Iniciada', demo.quando(coalesce(p_dia, 0), 8));
  end if;
  if v_status = 'concluida' and p_motivo is null then
    perform demo.hist(v, null, demo.nome(p_pessoa), 'Concluída', v_concl);
    if p_conferida then perform demo.hist(v, null, 'Wanderley', 'Serviço conferido: ficou bom', v_concl + interval '1 day'); end if;
    if p_pago then perform demo.hist(v, null, demo.nome(p_pagador), 'Mão de obra paga: ' || public.brl(p_valor), v_concl + interval '3 days'); end if;
  elsif p_motivo is not null then
    perform demo.hist(v, null, 'Wanderley', 'Tarefa cancelada: ' || p_motivo, v_concl);
  end if;
  return v;
end $$;

-- Cria um pedido de material já na etapa desejada, com o histórico de cada passo
create function demo.compra(
  p_tarefa uuid, p_itens text, p_estimado numeric, p_status text, p_por uuid, p_criada int,
  p_valor numeric default null, p_fornecedor text default null, p_previsao int default null, p_conselho boolean default false,
  p_local text default 'Almoxarifado · Portal BV', p_urgente boolean default false, p_obs text default null,
  p_fin uuid default null, p_recebeu text default 'Miriam', p_ata text default null, p_cancelada boolean default false
) returns uuid language plpgsql as $$
declare
  v uuid := gen_random_uuid();
  ordem text[] := array['solicitada', 'conselho', 'aprovada', 'comprada', 'recebida', 'entregue'];
  i int := array_position(ordem, p_status);
  t0 timestamptz := demo.quando(p_criada, 10) + make_interval(mins => (random() * 200)::int);
  v_val numeric := coalesce(p_valor, p_estimado);
  v_fin text := coalesce(demo.nome(p_fin), 'Thayná Rodrigues');
  t_aprov timestamptz := t0 + interval '1 day';
  t_cons timestamptz := t0 + interval '6 days';
  t_comp timestamptz := t0 + case when p_conselho then interval '7 days' else interval '2 days' end;
  t_rec timestamptz := t_comp + interval '3 days';
begin
  if i is null then i := 0; end if;  -- recusada
  insert into public.compras (id, tarefa_id, solicitante_id, itens, valor_estimado, valor, valor_aprovado, urgente, status, obs_financeiro,
                              via_conselho, decisao_conselho, data_reuniao, ata, fornecedor, previsao, comprado_em, local_guarda,
                              recebido_por, recebido_em, retirado_em, created_at, updated_at, cancelada_em)
  values (v, p_tarefa, p_por, p_itens, p_estimado,
          case when i >= 2 or p_status = 'conselho' or p_status = 'recusada' then v_val end,
          case when i >= 3 then v_val end, p_urgente, p_status, p_obs,
          p_conselho, case when p_conselho and i >= 3 then 'aprovado' when p_conselho and p_status = 'recusada' and not p_cancelada then 'recusado' end,
          case when p_conselho and i >= 3 then (t_cons)::date end, case when p_conselho and i >= 3 then p_ata end,
          case when i >= 4 then p_fornecedor end, case when i >= 4 then current_date + coalesce(p_previsao, 3) end,
          case when i >= 4 then t_comp end, case when i >= 5 then p_local end,
          case when i >= 5 then p_recebeu end, case when i >= 5 then t_rec end, case when i >= 6 then t_rec + interval '1 day' end,
          t0, now(), case when p_cancelada then now() - interval '6 days' end);

  perform demo.hist(p_tarefa, v, demo.nome(p_por), 'Pedido de material: ' || p_itens || ' (estimado ' || public.brl(p_estimado) || ')', t0);
  if p_conselho and (i >= 2 or p_status in ('conselho', 'recusada')) then
    perform demo.hist(p_tarefa, v, v_fin, 'Enviado ao conselho (acima do limite): ' || p_itens || ', ' || public.brl(v_val), t_aprov);
  end if;
  if i >= 3 then
    perform demo.hist(p_tarefa, v, case when p_conselho then 'Bruna Mendanha' else v_fin end,
      case when p_conselho then 'Conselho aprovou (reunião de ' || to_char(t_cons, 'DD/MM') || '): ' else 'Compra aprovada: ' end || p_itens || ', ' || public.brl(v_val),
      case when p_conselho then t_cons else t_aprov end);
  end if;
  if i >= 4 then perform demo.hist(p_tarefa, v, v_fin, 'Comprado em ' || p_fornecedor || ', ' || public.brl(v_val) || '. Previsão: ' || to_char(current_date + coalesce(p_previsao, 3), 'DD/MM'), t_comp); end if;
  if i >= 5 then perform demo.hist(p_tarefa, v, p_recebeu, 'Material chegou e está em ' || p_local, t_rec); end if;
  if i >= 6 then perform demo.hist(p_tarefa, v, 'Sistema', 'Material retirado para a tarefa', t_rec + interval '1 day'); end if;
  if p_status = 'recusada' and not p_cancelada then
    perform demo.hist(p_tarefa, v, v_fin, 'Pedido recusado' || case when p_conselho then ' pelo conselho' else '' end || ': ' || p_itens, t_aprov);
  elsif p_cancelada then
    perform demo.hist(p_tarefa, v, 'Sistema', 'Pedido cancelado junto com a tarefa: ' || p_itens, now() - interval '6 days');
  end if;
  return v;
end $$;

-- Pessoa da demonstração (as reais são encontradas pelo nome; as outras têm id fixo)
create function demo.pessoa(p_id uuid, p_nome text, p_papeis text[], p_espec text, p_vinculo text, p_fixo text, p_perfil text, p_zap text, p_empresa text default null)
returns uuid language plpgsql as $$
declare v uuid;
begin
  select id into v from public.pessoas where nome = p_nome and not demo limit 1;
  if v is not null then
    insert into public.demo_backup_pessoas (id, papeis, especialidade, vinculo, espaco_fixo, ativo, empresa, onboarding_em, whatsapp)
      select id, papeis, especialidade, vinculo, espaco_fixo, ativo, empresa, onboarding_em, whatsapp from public.pessoas where id = v
      on conflict (id) do nothing;
    update public.pessoas set papeis = p_papeis, especialidade = p_espec, vinculo = p_vinculo, espaco_fixo = p_fixo, ativo = true,
           empresa = p_empresa, perfil_demo = p_perfil, onboarding_em = coalesce(onboarding_em, now()),
           whatsapp = coalesce(whatsapp, p_zap) where id = v;
    return v;
  end if;
  insert into public.pessoas (id, nome, papeis, especialidade, vinculo, espaco_fixo, ativo, empresa, perfil_demo, whatsapp, onboarding_em, demo)
    values (p_id, p_nome, p_papeis, p_espec, p_vinculo, p_fixo, true, p_empresa, p_perfil, p_zap, now(), true)
    on conflict (id) do update set papeis = excluded.papeis, especialidade = excluded.especialidade, vinculo = excluded.vinculo,
       espaco_fixo = excluded.espaco_fixo, ativo = true, perfil_demo = excluded.perfil_demo, empresa = excluded.empresa;
  return p_id;
end $$;

create function demo.ligar_gatilhos(ligar boolean) returns void language plpgsql as $$
declare t text;
begin
  foreach t in array array['tarefas', 'compras', 'historico', 'notificacoes', 'pessoas', 'planos_manutencao', 'projetos', 'anexos'] loop
    execute format('alter table public.%I %s trigger user', t, case when ligar then 'enable' else 'disable' end);
  end loop;
end $$;

create function demo.apagar_dados() returns void language plpgsql as $$
begin
  delete from public.anexos; delete from public.historico; delete from public.notificacoes;
  delete from public.compras; delete from public.tarefas; delete from public.planos_manutencao; delete from public.projetos;
  delete from public.erros_app; delete from public.codigos_login;
end $$;

-- ---------------------------------------------------------------------------------
-- Monta (ou remonta) toda a demonstração, com datas contadas a partir de hoje
create function public.demo_popular() returns void language plpgsql security definer set search_path = public, demo as $$
declare
  pW uuid; pB uuid; pG uuid; pL uuid; pR uuid; pT uuid; pH uuid; pRM uuid; pFu uuid; pFe uuid;
  pMi uuid; pLe uuid; pK uuid; pE uuid; pLu uuid; pJ uuid; pFa uuid;
  prA uuid; prB uuid; prC uuid; prD uuid; pl1 uuid; pl2 uuid; pl3 uuid; pl4 uuid; pl5 uuid;
  t uuid; tA2 uuid; tA4 uuid; tC2 uuid; tC3 uuid; tV1 uuid; tV6 uuid; tV7 uuid; tV8 uuid; tV16 uuid; tB1 uuid; tB2 uuid; tL3 uuid; tE1 uuid;
  i int; esp text; quem uuid; titulos text[]; especs text[]; espacos text[] := array['pbv', 'pat', 'tbv', 'pra', 'tra', 'pcf'];
begin
  if not coalesce((select modo_demo from public.config where id = 1), false) then
    raise exception 'A demonstração está desligada (config.modo_demo).';
  end if;
  perform set_config('app.sistema', '1', true);
  perform demo.ligar_gatilhos(false);
  perform demo.apagar_dados();

  -- Pessoas ------------------------------------------------------------------------
  pW := demo.pessoa('dddddddd-0000-0000-0000-000000000001', 'Wanderley', '{gestao}', null, 'interno', null,
    'Gestão das obras e da equipe de serviços gerais. Monta a agenda, distribui as tarefas, confere os serviços e acompanha os pedidos de material.', '(81) 9 9101-0001');
  pB := demo.pessoa('dddddddd-0000-0000-0000-000000000002', 'Bruna Mendanha', '{gestao,secretaria}', null, 'interno', null,
    'Gestão geral da igreja. Acompanha o andamento de tudo e registra as decisões do conselho.', '(81) 9 9101-0002');
  pG := demo.pessoa('dddddddd-0000-0000-0000-000000000003', 'Guilherme Franco', '{gestao}', null, 'interno', null,
    'Pastor responsável pelo funcionamento da igreja. Acompanha o painel, os projetos, os gastos e a pauta do conselho.', '(81) 9 9101-0003');
  pL := demo.pessoa('dddddddd-0000-0000-0000-000000000004', 'Luis Siqueira', '{profissional}', 'luz', 'prestador', null,
    'Prestador fixo de som, luz de palco, projeção e rede, em todos os campus.', '(81) 9 9101-0004');
  pR := demo.pessoa('dddddddd-0000-0000-0000-000000000005', 'Ronaldo', '{profissional}', 'eletrica', 'prestador', null,
    'Eletricista, prestador fixo de todos os campus. Vê o dia dele no celular, inicia e conclui com foto e pede material.', '(81) 9 9101-0005');
  pT := demo.pessoa('dddddddd-0000-0000-0000-000000000006', 'Thayná Rodrigues', '{financeiro}', null, 'interno', null,
    'Financeiro. Analisa os pedidos de material, registra as compras e paga a mão de obra.', '(81) 9 9101-0006');
  pH := demo.pessoa('dddddddd-0000-0000-0000-000000000007', 'Hykaro', '{financeiro}', null, 'interno', null,
    'Pastor que gerencia o financeiro. Aprova compras e acompanha os gastos por espaço e por projeto.', '(81) 9 9101-0007');
  pRM := demo.pessoa('dddddddd-0000-0000-0000-000000000008', 'Rodrigo Matoso', '{profissional}', 'som', 'prestador', null,
    'Prestador fixo, responsável pela técnica de som de todos os campus.', '(81) 9 9101-0008');
  pFu := demo.pessoa('dddddddd-0000-0000-0000-000000000009', 'Fulano', '{profissional}', 'ti', 'externo', null,
    'Prestador eventual de rede, em todos os campus. Não usa o sistema: a Gestão registra o trabalho dele.', '(81) 9 9101-0009');
  pFe := demo.pessoa('dddddddd-0000-0000-0000-00000000000a', 'Felipe', '{profissional}', 'civil', 'externo', null,
    'Prestador eventual de obras mais complexas e drywall. Não usa o sistema: a Gestão registra o trabalho dele.', '(81) 9 9101-0010');
  pMi := demo.pessoa('dddddddd-0000-0000-0000-00000000000b', 'Miriam', '{profissional}', 'limpeza', 'interno', 'pbv',
    'Serviços gerais (ASG) do campus Boa Viagem. Recebe as tarefas de limpeza e reporta problemas que encontra.', '(81) 9 9101-0011');
  pLe := demo.pessoa('dddddddd-0000-0000-0000-00000000000c', 'Leandro', '{profissional}', 'limpeza', 'interno', 'pra',
    'Serviços gerais (ASG) do campus Recife Antigo.', '(81) 9 9101-0012');
  pK := demo.pessoa('dddddddd-0000-0000-0000-00000000000d', 'Karla', '{gestao}', null, 'interno', null,
    'Gestão do Pátio. Reporta os problemas do espaço e acompanha o que está sendo feito lá.', '(81) 9 9101-0013');
  pE := demo.pessoa('dddddddd-0000-0000-0000-00000000000e', 'Emanuel', '{profissional}', 'civil', 'interno', null,
    'Funcionário de obras e manutenção. Atende todos os campus, mais em Boa Viagem.', '(81) 9 9101-0014');
  pLu := demo.pessoa('dddddddd-0000-0000-0000-00000000000f', 'Lucas', '{profissional}', 'pintura', 'prestador', null,
    'Prestador fixo de obras e manutenção, mais focado em pintura. Atende todos os campus, mais no Recife Antigo.', '(81) 9 9101-0015');
  pJ := demo.pessoa('dddddddd-0000-0000-0000-000000000010', 'Junior', '{profissional}', 'limpeza', 'externo', null,
    'Prestador eventual de serviços gerais em Boa Viagem e no Pátio. Não usa o sistema.', '(81) 9 9101-0016');
  pFa := demo.pessoa('dddddddd-0000-0000-0000-000000000011', 'Fábio', '{profissional}', 'limpeza', 'interno', null,
    'Serviços gerais (ASG) em Boa Viagem e no Pátio.', '(81) 9 9101-0017');
  update public.config set limite_conselho = 5000 where id = 1;

  -- Projetos -----------------------------------------------------------------------
  insert into public.projetos (id, nome, espaco_id, descricao, orcamento, prazo, responsavel_id, status, created_at) values
    (gen_random_uuid(), 'Reforma da sala Kids', 'pbv', 'Divisória em drywall, elétrica nova, pintura e TV com projetor para as turmas de domingo.', 18000, current_date + 25, pW, 'andamento', now() - interval '40 days')
    returning id into prA;
  insert into public.projetos (id, nome, espaco_id, descricao, orcamento, prazo, responsavel_id, status, created_at) values
    (gen_random_uuid(), 'Climatização do auditório', 'pra', 'Quatro aparelhos split de 36.000 BTUs e a infraestrutura elétrica para eles.', 45000, current_date + 60, pW, 'andamento', now() - interval '20 days')
    returning id into prB;
  insert into public.projetos (id, nome, espaco_id, descricao, orcamento, prazo, responsavel_id, status, created_at) values
    (gen_random_uuid(), 'Rede e transmissão em todos os campus', 'tbv', 'Cabeamento estruturado, Wi-Fi e pontos de transmissão ao vivo.', 9000, current_date + 20, pW, 'andamento', now() - interval '30 days')
    returning id into prC;
  insert into public.projetos (id, nome, espaco_id, descricao, orcamento, prazo, responsavel_id, status, created_at) values
    (gen_random_uuid(), 'Pintura da fachada', 'tra', 'Lixar, corrigir as rachaduras e pintar a fachada do Portal RA.', 6000, current_date + 22, pW, 'planejamento', now() - interval '10 days')
    returning id into prD;

  -- Projeto A: Reforma da sala Kids -------------------------------------------------
  t := demo.tarefa('pbv', 'civil', 'Divisórias de drywall da sala Kids', pFe, -22, 3, 'integral', 'concluida', p_projeto => prA, p_criada => -38,
       p_valor => 2400, p_conferir => true, p_conferida => true, p_pago => true, p_pagador => pT, p_desc => 'Separar a sala em duas turmas com divisória acústica.');
  perform demo.compra(t, 'Placas de drywall, perfis e parafusos', 1800, 'entregue', pW, -30, 1850, 'Casa do Drywall');
  tA2 := demo.tarefa('pbv', 'eletrica', 'Rede elétrica nova da sala Kids', pR, -1, 3, 'manha', 'em_execucao', p_equipe => array[pE], p_projeto => prA,
       p_criada => -15, p_valor => 1500, p_conferir => true, p_desc => '8 tomadas novas, iluminação de LED e circuito separado para o ar-condicionado.');
  perform demo.compra(tA2, 'Cabos 2,5 mm, disjuntores e 8 tomadas', 950, 'entregue', pR, -10, 980, 'Elétrica Boa Viagem');
  t := demo.tarefa('pbv', 'pintura', 'Pintura da sala Kids', pLu, 4, 3, 'integral', p_projeto => prA, p_criada => -12, p_valor => 1200,
       p_desc => 'Tinta lavável, cores do projeto (azul e amarelo).');
  perform demo.compra(t, 'Tinta acrílica lavável (4 galões) e rolos', 760, 'aprovada', pLu, -2, p_fin => pT);
  tA4 := demo.tarefa('pbv', 'luz', 'Instalar TV e projetor na sala Kids', pL, 7, 1, 'tarde', 'aguardando_material', p_projeto => prA, p_criada => -12);
  perform demo.compra(tA4, 'Projetor 4.000 lumens e suporte de teto', 6800, 'comprada', pL, -11, 6650, 'Som & Imagem Recife', 3, true,
       p_ata => 'Aprovado por unanimidade. Usar o mesmo modelo do auditório.', p_fin => pH);
  t := demo.tarefa('pbv', 'limpeza', 'Limpeza pós-obra da sala Kids', p_projeto => prA, p_criada => -12, p_desc => 'Depois da pintura. Precisa de duas pessoas.');

  -- Projeto B: Climatização do auditório --------------------------------------------
  tB1 := demo.tarefa('pra', 'eletrica', 'Infraestrutura elétrica para os aparelhos de ar', pR, 8, 2, 'integral', 'aguardando_material', p_projeto => prB, p_criada => -6);
  perform demo.compra(tB1, 'Cabos 6 mm, disjuntores bipolares e eletrodutos', 2300, 'solicitada', pR, -1, p_urgente => false);
  tB2 := demo.tarefa('pra', 'refrig', 'Instalação dos 4 aparelhos split', p_status => 'aguardando_material', p_projeto => prB, p_criada => -18,
       p_desc => 'Contratar instalador credenciado depois da aprovação do conselho.');
  perform demo.compra(tB2, '4 aparelhos split 36.000 BTUs inverter', 28000, 'conselho', pW, -4, 27600, p_conselho => true,
       p_obs => '3 orçamentos anexados. Escolhido o de melhor garantia (5 anos).', p_fin => pT);

  -- Projeto C: Rede e transmissão ----------------------------------------------------
  t := demo.tarefa('tbv', 'ti', 'Cabeamento de rede do Portal BV', pFu, -15, 2, 'integral', 'concluida', p_equipe => array[pL], p_projeto => prC,
       p_criada => -28, p_valor => 900, p_pago => true, p_pagador => pT);
  perform demo.compra(t, 'Switch 24 portas gerenciável', 1650, 'entregue', pL, -25, 1620, 'Rede Forte Informática');
  tC2 := demo.tarefa('tbv', 'ti', 'Configurar switch e Wi-Fi do Portal BV', pL, -2, 1, 'tarde', 'concluida', p_projeto => prC, p_criada => -14,
       p_valor => 400, p_conferir => true, p_desc => 'Rede separada para visitantes e para a transmissão.');
  tC3 := demo.tarefa('pcf', 'ti', 'Cabeamento de rede da Casa Forte', pFu, 2, 1, 'integral', p_projeto => prC, p_criada => -9, p_valor => 700, p_status => 'aguardando_material');
  perform demo.compra(tC3, 'Caixa de cabo Cat6 (305 m) e conectores', 890, 'comprada', pL, -9, 870, 'Rede Forte Informática', -2);
  t := demo.tarefa('pra', 'ti', 'Ponto de transmissão no auditório', pL, 11, 1, 'tarde', p_equipe => array[pFu], p_projeto => prC, p_criada => -5);

  -- Projeto D: Pintura da fachada ----------------------------------------------------
  t := demo.tarefa('tra', 'pintura', 'Pintura da fachada do Portal RA', pLu, 12, 5, 'integral', p_projeto => prD, p_criada => -8, p_valor => 3200, p_conferir => true);
  perform demo.compra(t, 'Tinta para fachada (6 latas de 18 L) e massa', 1900, 'comprada', pLu, -6, 1840, 'Tintas Recife', 5);

  -- Avulsas desta semana e das próximas ------------------------------------------------
  tV1 := demo.tarefa('pat', 'eletrica', 'Trocar lâmpadas do estacionamento', pR, 0, 1, 'tarde', p_criada => -4, p_desc => '6 lâmpadas queimadas no fundo do estacionamento.');
  t := demo.tarefa('pbv', 'som', 'Mesa de som com canal ruidoso', pRM, 1, 1, p_ini => '14:00', p_fim => '17:00', p_criada => -2,
       p_desc => 'Canal 7 com chiado durante o culto de domingo.', p_por => pRM);
  t := demo.tarefa('tra', 'luz', 'Trocar refletor queimado do palco', pL, 2, 1, 'noite', 'aguardando_material', p_criada => -3);
  perform demo.compra(t, 'Refletor LED 200 W', 450, 'recebida', pL, -6, 430, 'Som & Imagem Recife', 0, p_fin => pT,
       p_local => 'Depósito · Portal RA', p_recebeu => 'Leandro');
  t := demo.tarefa('tra', 'civil', 'Conserto da porta de vidro da recepção', pE, 0, 1, 'manha', 'em_execucao', p_criada => -5, p_prio => 'alta');
  t := demo.tarefa('pat', 'limpeza', 'Limpeza das calhas', pJ, 3, 1, 'manha', p_criada => -6, p_valor => 300);
  tV6 := demo.tarefa('pbv', 'hidraulica', 'Vazamento na pia do banheiro feminino', p_criada => 0, p_prio => 'alta', p_por => pMi,
       p_desc => 'Água escorrendo por baixo da pia, o chão fica molhado. Fechei o registro por enquanto.');
  update public.tarefas set created_at = now() - interval '2 hours' where id = tV6;
  update public.historico set created_at = now() - interval '2 hours' where tarefa_id = tV6;
  tV7 := demo.tarefa('pat', 'civil', 'Infiltração na parede do salão', p_criada => -3, p_por => pK,
       p_desc => 'Mancha de umidade crescendo na parede do lado do palco, perto da janela.');
  tV8 := demo.tarefa('pat', 'eletrica', 'Instalar tomadas na recepção', p_criada => -10, p_desc => 'Duas tomadas para o computador e a impressora.');
  perform demo.hist(tV8, null, 'Wanderley', 'Agendada para ' || to_char(current_date - 1, 'DD/MM') || ' (manhã) com Ronaldo', demo.quando(-9, 11));
  perform demo.hist(tV8, null, 'Ronaldo', 'Não consegui fazer: faltou energia no prédio. Precisa desligar o quadro geral com aviso antes.', demo.quando(-1, 10));
  t := demo.tarefa('pat', 'som', 'Revisar caixas de som do salão', pRM, 5, 1, 'noite', p_criada => -6);
  perform demo.compra(t, 'Caixa de som ativa 15" (nova)', 3800, 'recusada', pRM, -5, 3800,
       p_obs => 'Dá para consertar a atual. Pedir orçamento de conserto do alto-falante.', p_fin => pH);
  tE1 := demo.tarefa('pcf', 'civil', 'Trocar fechadura da sala 3', pE, 1, 1, 'manha', p_criada => -3);
  t := demo.tarefa('pbv', 'civil', 'Fixar prateleiras do depósito', pE, 1, 1, 'tarde', p_criada => -2);  -- conflito: Casa Forte e Boa Viagem no mesmo dia
  t := demo.tarefa('pra', 'limpeza', 'Limpeza do auditório após o evento de jovens', pLe, 1, 1, 'manha', p_criada => -2);
  t := demo.tarefa('pbv', 'limpeza', 'Higienização dos bebedouros', pMi, 2, 1, 'manha', p_criada => -5);
  t := demo.tarefa('pat', 'limpeza', 'Organizar o depósito de cadeiras', pFa, 4, 1, 'tarde', p_equipe => array[pJ], p_criada => -4);
  t := demo.tarefa('pra', 'pintura', 'Refazer o rejunte do banheiro masculino', pLu, 0, 1, 'integral', 'em_execucao', p_criada => -6);
  t := demo.tarefa('tbv', 'hidraulica', 'Trocar a boia da caixa d''água', pE, 3, 1, 'manha', p_criada => -1);
  t := demo.tarefa('pcf', 'limpeza', 'Limpeza geral para o batismo', pFa, 6, 1, 'manha', p_criada => -3);
  t := demo.tarefa('pat', 'eletrica', 'Ligar a iluminação do jardim no temporizador', pR, 9, 1, 'tarde', p_criada => -2);

  -- Recentes: concluídas, a pagar, a conferir, cancelada --------------------------------
  tV16 := demo.tarefa('pbv', 'limpeza', 'Lavagem do estacionamento', pJ, -3, 1, 'manha', 'concluida', p_criada => -8, p_valor => 250);
  t := demo.tarefa('pra', 'som', 'Revisão dos microfones sem fio', pRM, -5, 1, 'tarde', 'concluida', p_criada => -9, p_conferir => true, p_conferida => true);
  t := demo.tarefa('pra', 'hidraulica', 'Desentupir o ralo da cozinha', pE, -12, 1, 'manha', 'concluida', p_criada => -13, p_prio => 'alta');
  t := demo.tarefa('pra', 'pintura', 'Pintura das salas do Kids RA', pLu, -30, 3, 'integral', 'concluida', p_criada => -45, p_valor => 1200, p_pago => true, p_pagador => pT);
  perform demo.compra(t, 'Tinta acrílica (3 galões) e fita crepe', 520, 'entregue', pLu, -36, 540, 'Tintas Recife', p_local => 'Depósito · Ponte RA', p_recebeu => 'Leandro');
  t := demo.tarefa('pat', 'civil', 'Troca do piso da cantina', p_criada => -20, p_status => 'concluida', p_dia => -6,
       p_motivo => 'O conselho adiou a reforma da cantina para o próximo ano.');
  update public.tarefas set data = null, data_fim = null where id = t;
  perform demo.compra(t, 'Piso porcelanato 60 m² e argamassa', 4200, 'recusada', pW, -18, p_cancelada => true, p_obs => 'Tarefa cancelada');

  -- Preventivas ------------------------------------------------------------------------
  insert into public.planos_manutencao (id, titulo, descricao, espaco_id, especialidade, pessoa_id, periodo, intervalo_meses, proxima, antecedencia_dias, ultima_gerada, created_at)
  values (gen_random_uuid(), 'Limpeza dos filtros do ar-condicionado', 'Todos os aparelhos do templo e das salas.', 'pbv', 'refrig', pE, 'manha', 1, current_date + 12, 7, current_date - 18, now() - interval '120 days')
  returning id into pl1;
  insert into public.planos_manutencao (id, titulo, descricao, espaco_id, especialidade, pessoa_id, periodo, intervalo_meses, proxima, antecedencia_dias, ultima_gerada, created_at)
  values (gen_random_uuid(), 'Revisão do sistema de som', 'Cabos, microfones, pilhas e mesa.', 'pra', 'som', pRM, 'tarde', 1, current_date + 35, 10, current_date - 5, now() - interval '150 days')
  returning id into pl2;
  insert into public.planos_manutencao (id, titulo, descricao, espaco_id, especialidade, pessoa_id, periodo, intervalo_meses, proxima, antecedencia_dias, ultima_gerada, created_at)
  values (gen_random_uuid(), 'Revisão do quadro geral de energia', 'Reapertar conexões e medir a temperatura dos disjuntores.', 'tbv', 'eletrica', pR, 'manha', 3, current_date + 40, 14, current_date - 50, now() - interval '200 days')
  returning id into pl3;
  insert into public.planos_manutencao (id, titulo, descricao, espaco_id, especialidade, pessoa_id, periodo, intervalo_meses, proxima, antecedencia_dias, ultima_gerada, created_at)
  values (gen_random_uuid(), 'Recarga dos extintores', 'Exigência do Corpo de Bombeiros.', 'pat', 'outros', null, 'manha', 12, current_date + 385, 30, current_date - 2, now() - interval '300 days')
  returning id into pl4;
  insert into public.planos_manutencao (id, titulo, descricao, espaco_id, especialidade, pessoa_id, periodo, intervalo_meses, proxima, antecedencia_dias, created_at)
  values (gen_random_uuid(), 'Dedetização', 'Empresa contratada; avisar a secretaria do campus.', 'pcf', 'limpeza', null, 'manha', 6, current_date + 70, 15, now() - interval '90 days')
  returning id into pl5;
  t := demo.tarefa('pbv', 'refrig', 'Limpeza dos filtros do ar-condicionado', pE, -18, 1, 'manha', 'concluida', p_plano => pl1, p_criada => -25);
  t := demo.tarefa('pbv', 'refrig', 'Limpeza dos filtros do ar-condicionado', pE, 12, 1, 'manha', p_plano => pl1, p_criada => -1);
  t := demo.tarefa('pra', 'som', 'Revisão do sistema de som', pRM, 5, 1, 'tarde', p_plano => pl2, p_criada => -5);
  t := demo.tarefa('tbv', 'eletrica', 'Revisão do quadro geral de energia', pR, -50, 1, 'manha', 'concluida', p_plano => pl3, p_criada => -60, p_conferir => true, p_conferida => true);
  t := demo.tarefa('pat', 'outros', 'Recarga dos extintores', p_plano => pl4, p_criada => -2, p_desc => 'Exigência do Corpo de Bombeiros.');

  -- Histórico dos últimos 6 meses (para os relatórios) ---------------------------------
  titulos := array['Trocar torneira do banheiro', 'Reparo no forro do corredor', 'Troca de reatores da iluminação', 'Pintura da sala de oração',
                   'Conserto do portão eletrônico', 'Revisão das caixas de retorno', 'Troca do cabo HDMI do telão', 'Limpeza da caixa d''água',
                   'Ajuste das portas do banheiro', 'Instalação de prateleiras na secretaria', 'Troca de vidro da janela', 'Reparo no telhado após a chuva'];
  especs := array['hidraulica', 'civil', 'eletrica', 'pintura', 'eletrica', 'som', 'luz', 'limpeza', 'civil', 'civil', 'civil', 'civil'];
  for i in 1..30 loop
    esp := espacos[1 + (i * 7) % 6];
    quem := case especs[1 + (i - 1) % 12] when 'eletrica' then pR when 'som' then pRM when 'luz' then pL when 'pintura' then pLu when 'limpeza' then pFa else pE end;
    t := demo.tarefa(esp, especs[1 + (i - 1) % 12], titulos[1 + (i - 1) % 12], quem, -35 - i * 5 - (i % 3), 1,
                     case when i % 2 = 0 then 'manha' else 'tarde' end, 'concluida', p_criada => -40 - i * 5,
                     p_por => case when i % 5 = 0 then pMi when i % 7 = 0 then pK else pW end,
                     p_valor => case when quem in (pLu, pFe) then 300 + (i % 4) * 150 end, p_pago => quem in (pLu, pFe), p_pagador => pT);
    if i % 3 <> 0 then
      perform demo.compra(t, case especs[1 + (i - 1) % 12] when 'eletrica' then 'Reatores e lâmpadas LED' when 'hidraulica' then 'Torneira e sifão'
                               when 'pintura' then 'Tinta e rolos' when 'som' then 'Cabos e conectores' when 'luz' then 'Cabo HDMI 15 m'
                               when 'limpeza' then 'Material de limpeza' else 'Material de construção' end,
                          80 + (i * 137) % 900, 'entregue', quem, -45 - i * 5, 90 + (i * 137) % 900, 'Fornecedor local');
    end if;
  end loop;

  -- Avisos de cada pessoa ------------------------------------------------------------
  perform demo.aviso(pW, 'Miriam reportou: Vazamento na pia do banheiro feminino (Ponte BV)', '/tarefas/' || tV6, 2);
  perform demo.aviso(pW, 'Ronaldo não conseguiu fazer "Instalar tomadas na recepção": faltou energia no prédio.', '/tarefas/' || tV8, 26);
  perform demo.aviso(pW, 'Luis concluiu "Configurar switch e Wi-Fi do Portal BV". Falta conferir o serviço.', '/tarefas/' || tC2, 40);
  perform demo.aviso(pW, 'Karla reportou: Infiltração na parede do salão (Pátio)', '/tarefas/' || tV7, 70, true);
  perform demo.aviso(pW, 'Ronaldo iniciou "Rede elétrica nova da sala Kids" (Ponte BV)', '/tarefas/' || tA2, 30, true);
  perform demo.aviso(pK, 'Sua demanda foi recebida: Infiltração na parede do salão', '/tarefas/' || tV7, 70, true);
  perform demo.aviso(pK, 'Ronaldo vai trocar as lâmpadas do estacionamento hoje à tarde', '/tarefas/' || tV1, 20);
  foreach quem in array array[pT, pH] loop
    perform demo.aviso(quem, 'Novo pedido de material: Cabos 6 mm, disjuntores bipolares e eletrodutos (R$ 2.300)', '/compras', 20);
    perform demo.aviso(quem, 'Serviço a pagar: R$ 250 · Lavagem do estacionamento (Ponte BV)', '/compras', 60);
    perform demo.aviso(quem, 'Entrega atrasada: Caixa de cabo Cat6 (305 m) e conectores', '/recebimentos', 8);
  end loop;
  foreach quem in array array[pB, pG] loop
    perform demo.aviso(quem, 'Pedido para o conselho: 4 aparelhos split 36.000 BTUs inverter (R$ 27.600)', '/conselho', 90);
    perform demo.aviso(quem, 'Reforma da sala Kids: 3 de 5 etapas em andamento', '/projetos/' || prA, 48, true);
  end loop;
  perform demo.aviso(pR, 'Você foi escalado: Trocar lâmpadas do estacionamento (Pátio), hoje à tarde', '/tarefas/' || tV1, 50);
  perform demo.aviso(pR, 'Seu pedido chegou: Cabos 2,5 mm, disjuntores e 8 tomadas, em Almoxarifado · Portal BV', '/tarefas/' || tA2, 100, true);
  perform demo.aviso(pL, 'Conselho aprovou seu pedido: Projetor 4.000 lumens e suporte de teto', '/tarefas/' || tA4, 120);
  perform demo.aviso(pL, 'Você foi escalado: Ponto de transmissão no auditório (Ponte RA)', '/app', 30);
  perform demo.aviso(pRM, 'Seu pedido foi recusado: Caixa de som ativa 15". Dá para consertar a atual.', '/app', 70);
  perform demo.aviso(pE, 'Você foi escalado para ajudar: Rede elétrica nova da sala Kids (Ponte BV)', '/tarefas/' || tA2, 110, true);
  perform demo.aviso(pE, 'Você foi escalado: Trocar fechadura da sala 3 (Casa Forte), amanhã de manhã', '/tarefas/' || tE1, 20);
  perform demo.aviso(pLu, 'Você foi escalado: Pintura da sala Kids (Ponte BV)', '/app', 150);
  perform demo.aviso(pMi, 'Sua demanda foi recebida: Vazamento na pia do banheiro feminino', '/tarefas/' || tV6, 2, true);
  perform demo.aviso(pLe, 'Você foi escalado: Limpeza do auditório após o evento de jovens', '/app', 25);
  perform demo.aviso(pFa, 'Você foi escalado: Organizar o depósito de cadeiras (Pátio)', '/app', 35);

  perform demo.ligar_gatilhos(true);
  perform set_config('app.sistema', '', true);
end $$;
revoke all on function public.demo_popular() from public, anon, authenticated;

-- Botão "voltar os dados ao original" (só a Gestão, só com a demonstração ligada)
create function public.demo_restaurar() returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.tem_papel('gestao') then raise exception 'Só a Gestão pode restaurar a demonstração.'; end if;
  perform public.demo_popular();
end $$;
revoke all on function public.demo_restaurar() from public, anon;
grant execute on function public.demo_restaurar() to authenticated;

-- Fim da demonstração: apaga tudo, remove as pessoas fictícias e devolve os cadastros reais
create function public.demo_encerrar() returns void language plpgsql security definer set search_path = public, demo as $$
begin
  perform set_config('app.sistema', '1', true);
  perform demo.ligar_gatilhos(false);
  perform demo.apagar_dados();
  delete from public.convites where pessoa_id in (select id from public.pessoas where demo);
  delete from public.push_inscricoes where pessoa_id in (select id from public.pessoas where demo);
  delete from auth.users where id in (select user_id from public.pessoas where demo and user_id is not null);
  delete from public.pessoas where demo;
  update public.pessoas p set papeis = b.papeis, especialidade = b.especialidade, vinculo = b.vinculo, espaco_fixo = b.espaco_fixo,
         ativo = b.ativo, empresa = b.empresa, onboarding_em = b.onboarding_em, whatsapp = b.whatsapp, perfil_demo = null
    from public.demo_backup_pessoas b where b.id = p.id;
  delete from public.demo_backup_pessoas;
  update public.config set modo_demo = false where id = 1;
  perform demo.ligar_gatilhos(true);
  perform set_config('app.sistema', '', true);
end $$;
revoke all on function public.demo_encerrar() from public, anon, authenticated;

-- Toda madrugada (3h em Recife) a demonstração volta ao original, com as datas de hoje
select cron.schedule('demo-restaurar', '0 6 * * *',
  $$select public.demo_popular() where (select modo_demo from public.config where id = 1)$$);

-- O app lê a descrição da pessoa na demonstração (o WhatsApp continua fechado)
grant select (perfil_demo, demo) on public.pessoas to authenticated;
