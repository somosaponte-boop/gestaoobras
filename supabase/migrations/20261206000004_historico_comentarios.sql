-- Observações escritas por quem participa da tarefa (ex.: ao concluir)
create function public.historico_autor() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.autor := public.nome_autor();
    new.created_at := now();
  end if;
  return new;
end $$;

create trigger historico_autor before insert on public.historico
for each row execute function public.historico_autor();

create policy historico_criar on public.historico for insert to authenticated
  with check (tarefa_id is not null and exists (select 1 from public.tarefas t where t.id = tarefa_id));

-- Fotos: quem enxerga a tarefa vê os arquivos; envio só para a própria pasta da tarefa
drop policy anexos_download on storage.objects;
create policy anexos_download on storage.objects for select to authenticated
  using (bucket_id = 'anexos' and exists (
    select 1 from public.anexos a where a.path = storage.objects.name));
