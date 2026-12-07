-- Ajudas dos testes do banco. O executor (scripts/testar-banco.mjs) roda este arquivo
-- antes de cada teste, tudo dentro de uma transação que é sempre desfeita.
create temp table _r (n serial, nome text, ok boolean, det text);
grant all on _r to authenticated; grant all on sequence _r_n_seq to authenticated;

-- Age como a pessoa (pelo id de login) com as regras de acesso valendo
create function pg_temp.como(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
-- Volta a ser o administrador (sem regras de acesso), para conferir resultados
create function pg_temp.admin() returns void language plpgsql as $$ begin execute 'reset role'; end $$;

-- Registra uma verificação
create function pg_temp.ok(nome text, cond boolean, det text default null) returns void language sql as $$
  insert into _r (nome, ok, det) values (nome, coalesce(cond, false), det) $$;
create function pg_temp.igual(nome text, obtido text, esperado text) returns void language sql as $$
  insert into _r (nome, ok, det) values (nome, obtido is not distinct from esperado,
    'obtido ' || coalesce(obtido, 'nulo') || ', esperado ' || coalesce(esperado, 'nulo')) $$;

-- O comando precisa funcionar
create function pg_temp.passa(nome text, cmd text) returns void language plpgsql as $$
begin
  execute cmd; perform pg_temp.ok(nome, true);
exception when others then perform pg_temp.ok(nome, false, 'erro: ' || sqlerrm);
end $$;
-- O comando precisa ser barrado (opcional: parte da mensagem esperada)
create function pg_temp.barra(nome text, cmd text, msg text default null) returns void language plpgsql as $$
begin
  execute cmd; perform pg_temp.ok(nome, false, 'passou, mas devia ser barrado');
exception when others then
  perform pg_temp.ok(nome, msg is null or sqlerrm ilike '%' || msg || '%', 'mensagem: ' || sqlerrm);
end $$;

-- Pessoas de teste (só existem dentro da transação)
-- a1/b1 Gestão · a2/b2 Financeiro · a3/b3 Secretaria · a4/b4 Carlos (elétrica) · a5/b5 Ajudante (elétrica) · a6/b6 Pedreiro (civil)
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'g@teste.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a2', 'f@teste.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a3', 's@teste.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a4', 'p@teste.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a5', 'a@teste.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a6', 'b@teste.local', 'authenticated', 'authenticated');
insert into public.pessoas (id, user_id, nome, whatsapp, papeis, especialidade) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'Gestor (teste)', '(81) 9 0000-0001', '{gestao}', null),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a2', 'Financeiro (teste)', '(81) 9 0000-0002', '{financeiro}', null),
  ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a3', 'Secretaria (teste)', '(81) 9 0000-0003', '{secretaria}', null),
  ('00000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-0000000000a4', 'Carlos (teste)', '(81) 9 0000-0004', '{profissional}', 'eletrica'),
  ('00000000-0000-0000-0000-0000000000b5', '00000000-0000-0000-0000-0000000000a5', 'Ajudante (teste)', '(81) 9 0000-0005', '{profissional}', 'eletrica'),
  ('00000000-0000-0000-0000-0000000000b6', '00000000-0000-0000-0000-0000000000a6', 'Pedreiro (teste)', '(81) 9 0000-0006', '{profissional}', 'civil');
update public.config set limite_conselho = 5000 where id = 1;
