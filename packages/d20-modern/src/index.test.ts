import { afterEach, describe, expect, it } from 'vitest'
import {
  COMPUTER_SECURITY_DC,
  D20_MODERN_SKILLS,
  FIND_FILE,
  actionPointsPerLevel,
  d20Modern,
  massiveDamageThreshold,
  resetRoller,
  setRoller,
} from './index.js'

function fixedRoller(...sequence: number[]): () => number {
  let i = 0
  return () => {
    const v = sequence[i % sequence.length]!
    i++
    return v
  }
}

const roll = (kind: string, params: Record<string, unknown>) => {
  const r = d20Modern.rules!.roll!(kind, params)
  if (!r) throw new Error(`kind ${kind} não suportado`)
  return r
}

afterEach(() => resetRoller())

describe('bundle', () => {
  it('24 condições do Character Condition Summary', () => {
    const ids = d20Modern.conditions.map((c) => c.id)
    expect(ids).toHaveLength(24)
    for (const id of ['flat-footed', 'disabled', 'dying', 'stable', 'pinned', 'cowering']) expect(ids).toContain(id)
  })

  it('41 perícias; NPC usa BAB', () => {
    expect(D20_MODERN_SKILLS).toHaveLength(41)
    expect(D20_MODERN_SKILLS).toContain('computer-use')
    expect(D20_MODERN_SKILLS).toContain('treat-injury')
    expect(d20Modern.npc?.family).toBe('d20')
    expect(d20Modern.npc?.model).toBe('bab')
  })

  it('tracker com Defense, massive damage, action points, Wealth e Reputation', () => {
    const keys = d20Modern.trackerFields.map((f) => f.key)
    for (const k of ['defense', 'massiveDamage', 'actionPoints', 'wealth', 'reputation']) expect(keys).toContain(k)
  })

  it('kind desconhecido → null', () => {
    expect(d20Modern.rules!.roll!('pool', {})).toBeNull()
  })
})

describe('tabelas', () => {
  it('Computer Use: Defeat Computer Security e Find File (iguais ao perfil d20modern do rpgterm-engine)', () => {
    expect(COMPUTER_SECURITY_DC).toEqual({ minimum: 20, average: 25, exceptional: 35, maximum: 40 })
    expect(Object.values(FIND_FILE).map((f) => f.dc)).toEqual([10, 15, 20, 25])
  })

  it('action points por nível e massive damage threshold', () => {
    expect(actionPointsPerLevel(1)).toBe(5)
    expect(actionPointsPerLevel(7)).toBe(8)
    expect(actionPointsPerLevel(4, 6)).toBe(8)
    expect(massiveDamageThreshold(12)).toBe(12)
    expect(massiveDamageThreshold(12, 3)).toBe(15)
  })
})

describe('d20 e action point', () => {
  it('action point soma 1d6', () => {
    setRoller(fixedRoller(10, 4))
    const r = roll('skill', { modifier: 3, actionPoint: true, dc: 17 })
    expect(r.total).toBe(17)
    expect(r.rolls).toEqual([10, 4])
    expect(r.notation).toBe('1d20+1d6+3')
    expect(r.notes).toEqual(['action point +4', 'sucesso', 'DC 17'])
  })

  it('save: 20 natural passa e 1 natural falha', () => {
    setRoller(fixedRoller(20))
    expect(roll('save', { modifier: -5, dc: 30 }).notes).toContain('sucesso')
    setRoller(fixedRoller(1))
    expect(roll('save', { modifier: 30, dc: 5 }).notes).toContain('falha')
  })
})

describe('ataque e crítico', () => {
  it('ameaça na faixa e confirma com segundo ataque', () => {
    setRoller(fixedRoller(19, 12))
    const r = roll('attack', { modifier: 5, targetDefense: 15, critRange: 19 })
    expect(r.rolls).toEqual([19, 12])
    expect(r.notes).toContain('acertou')
    expect(r.notes).toContain('crítico confirmado (17)')
  })

  it('confirmação que erra não vira crítico', () => {
    setRoller(fixedRoller(20, 3))
    const r = roll('attack', { modifier: 5, targetDefense: 15 })
    expect(r.notes).toContain('crítico não confirmado (8)')
  })

  it('ameaça que não acerta não ameaça; targetAC é alias', () => {
    setRoller(fixedRoller(19))
    const r = roll('attack', { modifier: 0, targetAC: 25, critRange: 19 })
    expect(r.notes).toEqual(['errou'])
  })

  it('dano crítico multiplica dados e modificador', () => {
    setRoller(fixedRoller(3))
    const r = roll('damage', { count: 2, sides: 6, modifier: 2, critMultiplier: 2 })
    expect(r.rolls).toHaveLength(4)
    expect(r.total).toBe(16)
  })
})

describe('ferimentos', () => {
  it('massive damage só quando o golpe excede o threshold', () => {
    setRoller(fixedRoller(10))
    expect(roll('massive-damage', { damage: 12, threshold: 12, fort: 2 }).notes).toEqual(['12 ≤ 12: sem massive damage'])
    expect(roll('massive-damage', { damage: 16, threshold: 12, fort: 2 }).notes).toEqual(['massive damage', 'falha', 'DC 15', 'HP cai pra −1 (morrendo)'])
    setRoller(fixedRoller(13))
    expect(roll('massive-damage', { damage: 16, threshold: 12, fort: 2 }).notes).toEqual(['massive damage', 'sucesso', 'DC 15'])
    expect(roll('massive-damage', { damage: 16, threshold: 12, hpAfter: 0 }).notes).toEqual(['HP já ≤ 0: sem teste de massive damage'])
  })

  it('estabilizar: Fort CD 20', () => {
    setRoller(fixedRoller(18))
    expect(roll('stabilize', { fort: 2 }).notes).toEqual(['sucesso', 'DC 20', 'estável'])
    setRoller(fixedRoller(5))
    expect(roll('stabilize', { fort: 2 }).notes).toEqual(['falha', 'DC 20', 'perde 1 HP'])
  })
})

describe('Computer Use', () => {
  it('Defeat Computer Security: falha por 5+ alerta o administrador', () => {
    setRoller(fixedRoller(10))
    expect(roll('computer-use', { modifier: 5, security: 'average' }).notes).toEqual(['falha', 'DC 25', 'administrador alertado'])
  })

  it('passar por 10+ vence as próximas checagens', () => {
    setRoller(fixedRoller(20))
    const r = roll('computer-use', { modifier: 15, security: 'minimum' })
    expect(r.notes).toContain('vence as próximas checagens de segurança da sessão')
  })

  it('Find File pelo tamanho do site', () => {
    setRoller(fixedRoller(12))
    expect(roll('computer-use', { modifier: 4, site: 'small-office' }).notes).toEqual(['sucesso', 'DC 15', 'tempo: 2 rounds'])
  })
})

describe('dano aplicado', () => {
  const apply = (n: number, ctx: Record<string, unknown>) => d20Modern.rules!.applyDamage!(n, ctx)
  it('imunidade, resistência e DR', () => {
    expect(apply(10, { type: 'fire', target: { immunity: ['fire'] } }).final).toBe(0)
    expect(apply(10, { type: 'fire', target: { resistance: { fire: 5 } } }).final).toBe(5)
    expect(apply(10, { type: 'ballistic', target: { dr: 3 } }).final).toBe(7)
    expect(apply(2, { target: { dr: 5 } }).final).toBe(0)
  })
})
