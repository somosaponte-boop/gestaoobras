# Obras · A Ponte

Gestão de obras e manutenção dos 6 espaços da A Ponte: agenda da equipe sem conflitos de endereço,
pedidos de material (pedido → Financeiro → conselho → compra → chegada → tarefa liberada) e o app
do profissional no celular.

- **Front:** React + Vite + TypeScript, PWA (instala no celular).
- **Banco e login:** Supabase (projeto `gestaoobras`, região São Paulo). As regras de negócio
  ficam no banco (gatilhos em `supabase/migrations`), então valem para qualquer tela.
- **Login:** nome + código de 6 números (Edge Functions em `supabase/functions`). Sem número de
  WhatsApp oficial, o código aparece em **Equipe** para a Gestão repassar.
- **Publicação:** GitHub Pages (https://somosaponte-boop.github.io/gestaoobras/). Cada `git push` na `main` publica pelo workflow `.github/workflows/publicar.yml`.

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # URL e chave pública do Supabase
npm run dev
```

## Banco

```bash
supabase db push --remote          # aplica migrations novas
supabase functions deploy <nome> --no-verify-jwt
supabase gen types typescript --linked > src/lib/database.types.ts
```

Testes das regras (rodam numa transação e desfazem tudo): `supabase/tests/regras.sql`.

Concepção completa e decisões: [`docs/CONCEPCAO.md`](docs/CONCEPCAO.md).
