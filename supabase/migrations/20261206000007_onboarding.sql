-- Onboarding do primeiro acesso: marca quando a pessoa concluiu o passo a passo
alter table public.pessoas add column onboarding_em timestamptz;

-- Quem já usava o sistema antes desta versão também vê o onboarding (é novo para todos)

-- A própria pessoa confirma ou corrige o WhatsApp (as regras de pessoas só deixam a Gestão editar)
create function public.atualizar_meu_whatsapp(p_whatsapp text) returns void
language plpgsql security definer set search_path = '' as $$
declare v text := nullif(regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g'), '');
begin
  if public.minha_pessoa() is null then raise exception 'SEM_ACESSO'; end if;
  if v is not null and length(v) not between 10 and 11 then
    raise exception 'WhatsApp inválido: use DDD + número';
  end if;
  update public.pessoas set whatsapp = case when v is null then whatsapp else p_whatsapp end where id = public.minha_pessoa();
end $$;

create function public.concluir_onboarding() returns void
language sql security definer set search_path = '' as $$
  update public.pessoas set onboarding_em = now() where id = public.minha_pessoa();
$$;

revoke all on function public.atualizar_meu_whatsapp(text), public.concluir_onboarding() from public, anon;
grant execute on function public.atualizar_meu_whatsapp(text), public.concluir_onboarding() to authenticated;
