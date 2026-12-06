-- Dados fixos da operação

insert into public.espacos (id, nome, curto, cor, bairro, grupo_rua, ordem) values
  ('pbv', 'A Ponte Boa Viagem',     'Ponte BV',   '#2f6fed', 'Boa Viagem',    'bv', 1),
  ('pat', 'O Pátio · Boa Viagem',   'Pátio',      '#8b5cf6', 'Boa Viagem',    'bv', 2),
  ('tbv', 'Portal · Boa Viagem',    'Portal BV',  '#e0457b', 'Boa Viagem',    'bv', 3),
  ('pra', 'A Ponte Recife Antigo',  'Ponte RA',   '#e08a1e', 'Recife Antigo', 'ra', 4),
  ('tra', 'Portal · Recife Antigo', 'Portal RA',  '#0e9bb5', 'Recife Antigo', 'ra', 5),
  ('pcf', 'A Ponte Casa Forte',     'Casa Forte', '#1f9d6b', 'Casa Forte',    'cf', 6);

insert into public.especialidades (id, nome, ordem) values
  ('eletrica',   'Elétrica', 1),
  ('civil',      'Obras civis', 2),
  ('hidraulica', 'Hidráulica', 3),
  ('som',        'Som', 4),
  ('luz',        'Luz e projeção', 5),
  ('ti',         'TI, rede e transmissão', 6),
  ('pintura',    'Pintura e marcenaria', 7),
  ('refrig',     'Climatização', 8),
  ('limpeza',    'Limpeza', 9),
  ('outros',     'Outros', 10);

insert into public.config (id, limite_conselho, whatsapp_ativo) values (1, 5000, false);

insert into public.locais_guarda (nome, espaco_id, ordem) values
  ('Almoxarifado · Ponte BV',  'pbv', 1),
  ('Almoxarifado · Portal BV', 'tbv', 2);

insert into public.cultos (nome, dia_semana, periodo, espacos) values
  ('Culto de terça',    2, 'noite',    array['pbv','pcf']),
  ('Cultos de domingo', 0, 'integral', array['pbv','pat','tbv','pra','tra','pcf']);
