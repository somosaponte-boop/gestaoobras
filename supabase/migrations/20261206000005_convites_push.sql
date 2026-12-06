-- =====================================================================
-- Link de convite (entrar sem digitar código) e notificações no celular
-- =====================================================================

-- Um convite ativo por pessoa; vale uma vez e expira em 24 h
create table public.convites (
  pessoa_id  uuid primary key references public.pessoas on delete cascade,
  token_hash text not null unique,
  expira_em  timestamptz not null,
  criado_por uuid references public.pessoas,
  criado_em  timestamptz not null default now()
);
alter table public.convites enable row level security;   -- só as funções do servidor

-- Aparelhos que aceitaram receber notificações
create table public.push_inscricoes (
  id        bigint generated always as identity primary key,
  pessoa_id uuid not null references public.pessoas on delete cascade,
  endpoint  text not null unique,
  p256dh    text not null,
  auth      text not null,
  criado_em timestamptz not null default now()
);
alter table public.push_inscricoes enable row level security;
create policy push_minhas_ler on public.push_inscricoes for select to authenticated
  using (pessoa_id = public.minha_pessoa());
create policy push_minhas_criar on public.push_inscricoes for insert to authenticated
  with check (pessoa_id = public.minha_pessoa());
create policy push_minhas_apagar on public.push_inscricoes for delete to authenticated
  using (pessoa_id = public.minha_pessoa());

-- Cada aviso novo dispara o envio para os aparelhos da pessoa
create extension if not exists pg_net with schema extensions;

create function public.disparar_push() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_segredo text;
begin
  if not exists (select 1 from public.push_inscricoes where pessoa_id = new.pessoa_id) then
    return null;
  end if;
  select decrypted_secret into v_segredo from vault.decrypted_secrets where name = 'push_segredo';
  if v_segredo is null then return null; end if;
  perform net.http_post(
    url     := 'https://gvokpyyenhawhbnhosdq.supabase.co/functions/v1/enviar-push',
    body    := jsonb_build_object('notificacao_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-segredo', v_segredo)
  );
  return null;
end $$;

create trigger notificacoes_push after insert on public.notificacoes
for each row execute function public.disparar_push();
