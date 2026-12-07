// Roda os testes do banco (supabase/tests/*.sql). Cada arquivo roda numa transação
// que é SEMPRE desfeita no final: nada fica gravado, nem no banco de produção.
// Uso: DB_URL=postgresql://... node scripts/testar-banco.mjs
import { readFileSync, readdirSync } from 'node:fs'
import pg from 'pg'

const url = process.env.DB_URL
if (!url) { console.error('Defina DB_URL'); process.exit(2) }
const dir = new URL('../supabase/tests/', import.meta.url)
const ajuda = readFileSync(new URL('_ajuda.sql', dir), 'utf8')
const arquivos = readdirSync(dir).filter((f) => f.endsWith('.sql') && !f.startsWith('_')).sort()
// --com=arquivo.sql: aplica antes (só dentro da transação) uma migração ainda não publicada
const extra = process.argv.filter((a) => a.startsWith('--com=')).map((a) => readFileSync(a.slice(6), 'utf8')).join('\n')

let falhas = 0, total = 0
for (const f of arquivos) {
  const c = new pg.Client({ connectionString: url, ssl: url.includes('localhost') || url.includes('127.0.0.1') ? false : { rejectUnauthorized: false } })
  await c.connect()
  console.log(`\n${f}`)
  try {
    await c.query('begin')
    if (extra) await c.query(extra)
    await c.query(ajuda)
    await c.query(readFileSync(new URL(f, dir), 'utf8'))
    await c.query('reset role')
    const { rows } = await c.query('select nome, ok, det from _r order by n')
    if (!rows.length) { console.log('  ✗ nenhuma verificação'); falhas++ }
    for (const r of rows) {
      total++
      if (!r.ok) falhas++
      console.log(`  ${r.ok ? '✓' : '✗'} ${r.nome}${r.ok ? '' : `  (${r.det ?? ''})`}`)
    }
  } catch (e) {
    falhas++
    console.log(`  ✗ o arquivo parou com erro: ${e.message}`)
  } finally {
    await c.query('rollback').catch(() => {})
    await c.end()
  }
}
console.log(`\n${total - falhas >= 0 ? total - falhas : 0}/${total} verificações ok${falhas ? `, ${falhas} falha(s)` : ''}`)
process.exit(falhas ? 1 : 0)
