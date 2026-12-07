import { describe, expect, it } from 'vitest'
import { conflitos, cruza, diasDa, horarioValido, naTarefa, noDia, pessoasDa, situacao, sobrepoe } from './regras'
import type { Espaco, Pessoa, Tarefa } from './supabase'

// Espaços como no banco: pbv, pat e tbv na mesma rua (bv); pra e tra em outra (ra)
const espacos = [
  { id: 'pbv', grupo_rua: 'bv' }, { id: 'pat', grupo_rua: 'bv' }, { id: 'tbv', grupo_rua: 'bv' },
  { id: 'pra', grupo_rua: 'ra' }, { id: 'tra', grupo_rua: 'ra' }, { id: 'pcf', grupo_rua: 'cf' },
] as Espaco[]
let n = 0
const tarefa = (x: Partial<Tarefa>) => ({
  id: 't' + ++n, status: 'agendada', pessoa_id: 'carlos', equipe: [], espaco_id: 'pbv', data: '2027-01-12', data_fim: null,
  periodo: 'manha', hora_inicio: null, hora_fim: null, ...x,
}) as Tarefa
const carlos = { id: 'carlos', espaco_fixo: null } as Pessoa

describe('datas', () => {
  it('tarefa de um dia', () => {
    const t = tarefa({})
    expect(noDia(t, '2027-01-12')).toBe(true)
    expect(noDia(t, '2027-01-13')).toBe(false)
    expect(diasDa(t)).toEqual(['2027-01-12'])
  })
  it('tarefa de vários dias, virando o mês', () => {
    const t = tarefa({ data: '2027-01-30', data_fim: '2027-02-02' })
    expect(diasDa(t)).toEqual(['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02'])
    expect(noDia(t, '2027-02-01')).toBe(true)
    expect(cruza(t, '2027-02-02', '2027-02-10')).toBe(true)
    expect(cruza(t, '2027-02-03', '2027-02-10')).toBe(false)
  })
  it('sem data não acontece em dia nenhum', () => {
    const t = tarefa({ data: null })
    expect(noDia(t, '2027-01-12')).toBe(false)
    expect(diasDa(t)).toEqual([])
  })
})

describe('equipe', () => {
  it('responsável primeiro, depois ajudantes', () => {
    const t = tarefa({ equipe: ['ana', 'joao'] })
    expect(pessoasDa(t)).toEqual(['carlos', 'ana', 'joao'])
    expect(naTarefa(t, 'ana')).toBe(true)
    expect(naTarefa(t, 'pedro')).toBe(false)
    expect(naTarefa(t, null)).toBe(false)
  })
})

describe('horários', () => {
  it('manhã e tarde não se sobrepõem; dia todo sobrepõe tudo', () => {
    const m = { periodo: 'manha', hora_inicio: null, hora_fim: null }
    expect(sobrepoe(m, { ...m, periodo: 'tarde' })).toBe(false)
    expect(sobrepoe(m, { ...m, periodo: 'integral' })).toBe(true)
    expect(sobrepoe(m, { periodo: 'horario', hora_inicio: '09:00', hora_fim: '10:00' })).toBe(true)
    expect(sobrepoe(m, { periodo: 'horario', hora_inicio: '12:00', hora_fim: '13:00' })).toBe(false)
  })
  it('horário específico precisa de fim depois do início', () => {
    expect(horarioValido({ periodo: 'horario', hora_inicio: '10:00', hora_fim: '09:00' })).toBe(false)
    expect(horarioValido({ periodo: 'horario', hora_inicio: '09:00', hora_fim: '10:00' })).toBe(true)
    expect(horarioValido({ periodo: 'manha', hora_inicio: null, hora_fim: null })).toBe(true)
  })
})

describe('situação ao escalar (espelho do banco)', () => {
  const ts = [tarefa({ id: 'a', espaco_id: 'pbv', periodo: 'manha' })]
  const slot = (periodo: string) => ({ periodo, hora_inicio: null, hora_fim: null })
  it('mesma rua em outro horário é permitido', () => {
    const s = situacao(ts, espacos, carlos, '2027-01-12', slot('tarde'), 'pat')
    expect(s.rua.map((t) => t.id)).toEqual(['a'])
    expect(s.duro).toEqual([])
  })
  it('outra rua no mesmo dia bloqueia', () => {
    expect(situacao(ts, espacos, carlos, '2027-01-12', slot('noite'), 'pra').duro.map((t) => t.id)).toEqual(['a'])
  })
  it('mesma rua no mesmo horário bloqueia', () => {
    expect(situacao(ts, espacos, carlos, '2027-01-12', slot('manha'), 'tbv').duro.map((t) => t.id)).toEqual(['a'])
  })
  it('a própria tarefa e as concluídas não contam', () => {
    expect(situacao(ts, espacos, carlos, '2027-01-12', slot('noite'), 'pra', 'a').duro).toEqual([])
    const feitas = [tarefa({ espaco_id: 'pbv', status: 'concluida' })]
    expect(situacao(feitas, espacos, carlos, '2027-01-12', slot('noite'), 'pra').duro).toEqual([])
  })
  it('vale para o ajudante e para os outros dias da tarefa', () => {
    const longa = [tarefa({ id: 'l', pessoa_id: 'ana', equipe: ['carlos'], data: '2027-01-10', data_fim: '2027-01-14' })]
    expect(situacao(longa, espacos, carlos, '2027-01-13', slot('noite'), 'pra').duro.map((t) => t.id)).toEqual(['l'])
  })
  it('lotação fixa em outro espaço bloqueia', () => {
    const fixa = { id: 'carlos', espaco_fixo: 'pcf' } as Pessoa
    expect(situacao([], espacos, fixa, '2027-01-12', slot('manha'), 'pbv').base).toBe('pcf')
  })
})

describe('conflitos na agenda', () => {
  it('acha o conflito do ajudante no 2º dia e ignora o passado', () => {
    const ts = [
      tarefa({ id: 'x', pessoa_id: 'carlos', equipe: ['ana'], espaco_id: 'pbv', data: '2027-01-10', data_fim: '2027-01-12' }),
      tarefa({ id: 'y', pessoa_id: 'joao', equipe: ['ana'], espaco_id: 'pra', data: '2027-01-11', periodo: 'tarde' }),
      tarefa({ id: 'z', pessoa_id: 'carlos', espaco_id: 'pra', data: '2027-01-01' }),
      tarefa({ id: 'w', pessoa_id: 'carlos', espaco_id: 'pbv', data: '2027-01-01' }),
    ]
    const c = conflitos(ts, espacos, '2027-01-05')
    expect(c).toHaveLength(1)
    expect(c[0]).toMatchObject({ pessoa_id: 'ana', data: '2027-01-11' })
    expect(c[0].tarefas.map((t) => t.id).sort()).toEqual(['x', 'y'])
  })
  it('mesma rua em horários diferentes não é conflito', () => {
    const ts = [tarefa({ espaco_id: 'pbv', periodo: 'manha' }), tarefa({ espaco_id: 'pat', periodo: 'tarde' })]
    expect(conflitos(ts, espacos, '2027-01-01')).toEqual([])
  })
})
