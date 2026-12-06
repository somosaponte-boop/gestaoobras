-- O aparelho passa a avisar só quem está conectado nele (troca de pessoa no mesmo celular)
create function public.registrar_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.minha_pessoa() is null then raise exception 'Sem acesso.'; end if;
  insert into public.push_inscricoes (pessoa_id, endpoint, p256dh, auth)
  values (public.minha_pessoa(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set pessoa_id = excluded.pessoa_id, p256dh = excluded.p256dh, auth = excluded.auth, criado_em = now();
end $$;
grant execute on function public.registrar_push(text, text, text) to authenticated;
