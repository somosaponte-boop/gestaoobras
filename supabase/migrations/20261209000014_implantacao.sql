-- Checklist de implantação (só a Gestão vê a tela).
-- Guarda os passos marcados à mão: { "<passo>": { "em": "<data>", "por": "<nome>" } }.
-- Os demais passos o sistema confere sozinho a partir dos dados.
alter table public.config add column if not exists implantacao jsonb not null default '{}'::jsonb;
