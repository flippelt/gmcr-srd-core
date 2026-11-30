/**
 * d20 Modern (Modern System Reference Document).
 *
 * As mecânicas derivam do Modern System Reference Document (MSRD) da Wizards
 * of the Coast, sob a Open Game License v1.0a:
 *   https://www.opengamingfoundation.org/ogl.html
 *
 * Implementação original; resumos de condições são paráfrases próprias. Termos
 * de game design (Defense, Massive Damage Threshold, Action Points, Wealth,
 * Computer Use etc.) são Open Game Content do MSRD.
 */

import type {
  ConditionDef,
  DicePreset,
  RollResult,
  System,
  SystemRules,
  TrackerField,
} from '@lippelt/srd-core'

// ============================================================================
// Random helper
// ============================================================================

type Roller = (sides: number) => number

let roller: Roller = (sides: number) => Math.floor(Math.random() * sides) + 1

/** Substitui o gerador de dados (use em testes). Restaurar com `resetRoller`. */
export function setRoller(fn: Roller): void {
  roller = fn
}

/** Restaura o gerador padrão (Math.random). */
export function resetRoller(): void {
  roller = (sides: number) => Math.floor(Math.random() * sides) + 1
}

function rollDice(sides: number, count = 1): number[] {
  const out: number[] = []
  for (let i = 0; i < count; i++) out.push(roller(sides))
  return out
}

function modStr(modifier: number): string {
  return modifier === 0 ? '' : modifier > 0 ? `+${modifier}` : `${modifier}`
}

// ============================================================================
// Tabelas e helpers
// ============================================================================

/** Modificador de habilidade: floor((score - 10) / 2). */
export function abilityMod(score: number): number {
  return Math.floor((score - 10) / 2)
}

/** Action points ganhos por nível numa classe básica: 5 + metade do nível de personagem. */
export function actionPointsPerLevel(characterLevel: number, base = 5): number {
  return base + Math.floor(characterLevel / 2)
}

/** Massive damage threshold = valor de Constituição (+ bônus, ex.: Improved Damage Threshold). */
export function massiveDamageThreshold(constitution: number, bonus = 0): number {
  return constitution + bonus
}

/** DC do teste de Fortitude contra massive damage. */
export const MASSIVE_DAMAGE_DC = 15
/** DC do teste de Fortitude pra estabilizar enquanto morre (e pra recuperar consciência). */
export const STABILIZE_DC = 20
/** DC do teste de Fortitude contra dano não letal ≥ Constituição. */
export const NONLETHAL_DC = 15

/** Níveis de segurança de computador → DC de Defeat Computer Security. */
export const COMPUTER_SECURITY_DC = {
  minimum: 20,
  average: 25,
  exceptional: 35,
  maximum: 40,
} as const
export type SecurityLevel = keyof typeof COMPUTER_SECURITY_DC

/** Tamanho do site → DC e tempo de Find File (localizar dado num sistema desconhecido). */
export const FIND_FILE = {
  personal: { dc: 10, time: '1 round' },
  'small-office': { dc: 15, time: '2 rounds' },
  'large-office': { dc: 20, time: '1 minute' },
  'massive-corporate': { dc: 25, time: '10 minutes' },
} as const
export type SiteSize = keyof typeof FIND_FILE

/** Degrade Programming: DC e tempo por alcance (+2 de DC por computador extra no mesmo site). */
export const DEGRADE_PROGRAMMING = {
  crash: { dc: 10, time: '1 minute' },
  destroy: { dc: 15, time: '10 minutes' },
  damage: { dc: 20, time: '10 minutes' },
} as const

/** Outras DCs fixas de Computer Use. */
export const COMPUTER_USE_DC = {
  coverTracks: 20,
  findSiteOnline: 10,
  writeProgram: 20,
  /** Interceptar celular com interceptador (25 se souber o número). */
  interceptCall: 35,
  interceptCallKnownNumber: 25,
} as const

// ============================================================================
// Presets de dados
// ============================================================================

const DICE_PRESETS: DicePreset[] = [
  { id: 'd20', label: 'd20', notation: '1d20', category: 'check' },
  { id: 'action-point', label: 'Action Point', notation: '1d6', category: 'check', description: 'Gastar 1 action point soma 1d6 a um d20 (ataque, perícia, habilidade, nível ou resistência).' },
  { id: 'd4', label: 'd4', notation: '1d4', category: 'damage' },
  { id: 'd6', label: 'd6', notation: '1d6', category: 'damage' },
  { id: 'd8', label: 'd8', notation: '1d8', category: 'damage' },
  { id: 'd10', label: 'd10', notation: '1d10', category: 'damage' },
  { id: 'd12', label: 'd12', notation: '1d12', category: 'damage' },
  { id: '2d6', label: '2d6', notation: '2d6', category: 'damage', description: 'Dano de várias armas de fogo.' },
  { id: 'd100', label: 'd%', notation: '1d100', category: 'special' },
]

// ============================================================================
// Condições — Character Condition Summary do MSRD (paráfrases)
// ============================================================================

const CONDITIONS: ConditionDef[] = [
  { id: 'ability-damaged', label: 'Ability Damaged', summary: 'Perdeu pontos de habilidade temporariamente; recupera 1 por noite de descanso.' },
  { id: 'ability-drained', label: 'Ability Drained', summary: 'Perdeu pontos de habilidade de forma permanente.' },
  { id: 'blinded', label: 'Blinded', summary: 'Cego: tudo tem camuflagem total (50% de erro); Des efetiva 3; −4 em perícias de For/Des e de visão; sem Spot.' },
  { id: 'cowering', label: 'Cowering', summary: 'Paralisado de medo: perde Des na Defense, sem ações, −2 na Defense (normalmente 10 rodadas).' },
  { id: 'dazed', label: 'Dazed', summary: 'Pasmo: sem ações, mas mantém a Defense normal (normalmente 1 rodada).' },
  { id: 'dead', label: 'Dead', summary: 'Morto: HP −10 ou menos, ou Con 0.' },
  { id: 'deafened', label: 'Deafened', summary: 'Surdo: −4 em iniciativa; sem testes de Listen.' },
  { id: 'disabled', label: 'Disabled', summary: 'Incapacitado com 0 HP: só uma ação de movimento ou de ataque por turno; ação extenuante causa 1 de dano.' },
  { id: 'dying', label: 'Dying', summary: 'Morrendo (−1 a −9 HP): inconsciente; perde 1 HP por rodada até estabilizar (Fort CD 20) ou morrer.' },
  { id: 'entangled', label: 'Entangled', summary: 'Enredado: −2 em ataques e −4 em Des; meia velocidade (ou preso se ancorado), sem correr nem investir.' },
  { id: 'exhausted', label: 'Exhausted', summary: 'Exausto: meia velocidade, sem correr nem investir, −6 em For e Des; 1 hora de descanso → fatigado.' },
  { id: 'fatigued', label: 'Fatigued', summary: 'Fatigado: sem correr nem investir, −2 em For e Des; 8 horas de descanso removem.' },
  { id: 'flat-footed', label: 'Flat-Footed', summary: 'Desprevenido (ainda não agiu no combate): perde o bônus de Des na Defense.' },
  { id: 'grappled', label: 'Grappled', summary: 'Agarrado: só ataca desarmado, com arma leve ou tenta escapar; perde Des na Defense (exceto contra quem o agarra).' },
  { id: 'helpless', label: 'Helpless', summary: 'Indefeso (paralisado, dormindo, inconsciente): Defense efetiva 5 + tamanho; sujeito a golpe de misericórdia.' },
  { id: 'nauseated', label: 'Nauseated', summary: 'Nauseado: só uma ação de movimento por turno; não ataca nem se concentra.' },
  { id: 'panicked', label: 'Panicked', summary: 'Em pânico: foge o mais rápido possível (encolhe-se se não puder); defende-se, mas não ataca.' },
  { id: 'paralyzed', label: 'Paralyzed', summary: 'Paralisado: cai e não se move (For e Des efetivas 0); indefeso.' },
  { id: 'pinned', label: 'Pinned', summary: 'Imobilizado num agarrão: −4 na Defense contra corpo a corpo e perde Des na Defense (não está indefeso).' },
  { id: 'prone', label: 'Prone', summary: 'Caído: −4 em ataques corpo a corpo; +4 na Defense contra distância, −4 contra corpo a corpo.' },
  { id: 'shaken', label: 'Shaken', summary: 'Abalado: −2 em ataques, resistências e perícias.' },
  { id: 'stable', label: 'Stable', summary: 'Estável: parou de morrer, mas continua inconsciente.' },
  { id: 'stunned', label: 'Stunned', summary: 'Atordoado: perde Des, larga o que segura, sem ataques nem movimento, −2 na Defense (normalmente 1 rodada).' },
  { id: 'unconscious', label: 'Unconscious', summary: 'Inconsciente: indefeso e normalmente caído.' },
]

// ============================================================================
// Tracker fields
// ============================================================================

const TRACKER_FIELDS: TrackerField[] = [
  { key: 'defense', label: 'Def', kind: 'integer', min: 0, max: 50, default: 10, description: 'Defense: 10 + Des + bônus de classe + equipamento + tamanho.' },
  { key: 'fort', label: 'Fort', kind: 'integer', min: -10, max: 30, default: 0, description: 'Bônus de Fortitude.' },
  { key: 'ref', label: 'Ref', kind: 'integer', min: -10, max: 30, default: 0, description: 'Bônus de Reflexos.' },
  { key: 'will', label: 'Will', kind: 'integer', min: -10, max: 30, default: 0, description: 'Bônus de Vontade.' },
  { key: 'bab', label: 'BBA', kind: 'integer', min: 0, max: 25, default: 0, description: 'Bônus base de ataque.' },
  { key: 'massiveDamage', label: 'MDT', kind: 'integer', min: 1, max: 40, default: 10, description: 'Massive damage threshold (= Con): um golpe acima disso pede Fort CD 15 ou cai a −1 HP.' },
  { key: 'actionPoints', label: 'AP', kind: 'integer', min: 0, max: 99, default: 5, description: 'Action points: 1 ponto soma 1d6 a um d20.' },
  { key: 'wealth', label: 'Wealth', kind: 'integer', min: 0, max: 60, default: 0, description: 'Bônus de Wealth.' },
  { key: 'reputation', label: 'Rep', kind: 'integer', min: 0, max: 20, default: 0, description: 'Bônus de Reputation.' },
]

// ============================================================================
// Rolagens
// ============================================================================

interface D20Params {
  modifier?: number
  /** Gastar 1 action point: soma 1d6 ao d20. */
  actionPoint?: boolean
}

interface D20Roll extends RollResult {
  natural: number
}

function rollD20({ modifier = 0, actionPoint = false }: D20Params): D20Roll {
  const d20 = rollDice(20)[0]!
  const rolls = [d20]
  const notes: string[] = []
  let total = d20 + modifier
  if (actionPoint) {
    const ap = rollDice(6)[0]!
    rolls.push(ap)
    total += ap
    notes.push(`action point +${ap}`)
  }
  if (d20 === 20) notes.push('20 natural')
  if (d20 === 1) notes.push('1 natural')
  return { rolls, modifier, total, notation: `1d20${actionPoint ? '+1d6' : ''}${modStr(modifier)}`, notes, natural: d20 }
}

function strip(r: D20Roll): RollResult {
  const { rolls, modifier, total, notation, notes } = r
  return { rolls, modifier, total, notation, notes }
}

function vsDC(r: D20Roll, dc: number, extra: string[] = []): RollResult {
  const notes = [...(r.notes ?? []), ...extra]
  notes.push(r.total >= dc ? 'sucesso' : 'falha', `DC ${dc}`)
  return { ...strip(r), notes }
}

function rollCheck(params: D20Params & { dc?: number }): RollResult {
  const r = rollD20(params)
  return params.dc === undefined ? strip(r) : vsDC(r, params.dc)
}

interface SaveParams extends D20Params {
  dc: number
}

/** Teste de resistência: 20 natural passa, 1 natural falha. */
function rollSave(params: SaveParams): RollResult {
  const r = rollD20(params)
  const passed = r.natural === 20 ? true : r.natural === 1 ? false : r.total >= params.dc
  return { ...strip(r), notes: [...(r.notes ?? []), passed ? 'sucesso' : 'falha', `DC ${params.dc}`] }
}

interface AttackParams extends D20Params {
  /** Defense do alvo. */
  targetDefense?: number
  /** Alias de targetDefense (compatível com os outros sistemas d20). */
  targetAC?: number
  /** Menor d20 que ameaça crítico (default 20; ex.: 19 em várias armas). */
  critRange?: number
  /**
   * Rola a confirmação quando há ameaça (default true). A confirmação é outro
   * ataque com o mesmo modificador: crítico se ele também acertaria.
   */
  confirm?: boolean
}

function rollAttack(params: AttackParams): RollResult {
  const r = rollD20(params)
  const notes = [...(r.notes ?? [])]
  const defense = params.targetDefense ?? params.targetAC
  const critRange = Math.min(20, Math.max(2, params.critRange ?? 20))
  const natural1 = r.natural === 1
  const hit = defense === undefined ? null : r.natural === 20 || (!natural1 && r.total >= defense)
  const threat = r.natural >= critRange && !natural1 && hit !== false
  if (hit !== null) notes.push(hit ? 'acertou' : natural1 ? 'erro automático' : 'errou')
  if (threat) {
    notes.push(`ameaça de crítico (${r.natural} ≥ ${critRange})`)
    if (params.confirm !== false && defense !== undefined) {
      const c = rollDice(20)[0]!
      r.rolls.push(c)
      const confirmTotal = c + (params.modifier ?? 0)
      const confirmed = c !== 1 && (c === 20 || confirmTotal >= defense)
      notes.push(confirmed ? `crítico confirmado (${confirmTotal})` : `crítico não confirmado (${confirmTotal})`)
    }
  }
  return { ...strip(r), notes }
}

interface DamageParams {
  count: number
  sides: number
  modifier?: number
  /** Multiplicador de crítico (×2 padrão; algumas armas ×3). */
  critMultiplier?: number
}

/** Dano NdM+K; no crítico, rola os dados e soma o modificador `critMultiplier` vezes. */
function rollDamage({ count, sides, modifier = 0, critMultiplier }: DamageParams): RollResult {
  const m = critMultiplier && critMultiplier > 1 ? Math.trunc(critMultiplier) : 1
  const dice = rollDice(sides, count * m)
  const sum = dice.reduce((a, b) => a + b, 0)
  return {
    rolls: dice,
    modifier: modifier * m,
    total: Math.max(0, sum + modifier * m),
    notation: `${count * m}d${sides}${modStr(modifier * m)}${m > 1 ? ` (crit ×${m})` : ''}`,
    notes: m > 1 ? [`dano crítico ×${m}`] : [],
  }
}

interface MassiveParams extends D20Params {
  /** Dano de um único golpe. */
  damage: number
  /** Massive damage threshold do alvo (normalmente a Con). */
  threshold: number
  /** Modificador de Fortitude (alias de modifier). */
  fort?: number
  /** HP depois do golpe; se ≤ 0 o golpe já derrubou e não há teste. */
  hpAfter?: number
}

/**
 * Massive damage: golpe que EXCEDE o threshold sem levar o HP a 0 ou menos
 * pede Fort CD 15; falha → HP cai pra −1 (morrendo). Fora disso, não rola.
 */
function rollMassiveDamage(params: MassiveParams): RollResult | null {
  if (params.hpAfter !== undefined && params.hpAfter <= 0) {
    return { rolls: [], modifier: 0, total: 0, notation: '—', notes: ['HP já ≤ 0: sem teste de massive damage'] }
  }
  if (params.damage <= params.threshold) {
    return { rolls: [], modifier: 0, total: 0, notation: '—', notes: [`${params.damage} ≤ ${params.threshold}: sem massive damage`] }
  }
  const r = rollSave({ modifier: params.fort ?? params.modifier ?? 0, actionPoint: params.actionPoint, dc: MASSIVE_DAMAGE_DC })
  const failed = r.notes?.includes('falha')
  return { ...r, notes: ['massive damage', ...(r.notes ?? []), ...(failed ? ['HP cai pra −1 (morrendo)'] : [])] }
}

interface StabilizeParams extends D20Params {
  fort?: number
}

/** Personagem morrendo: Fort CD 20 por rodada; sucesso estabiliza, falha perde 1 HP. */
function rollStabilize(params: StabilizeParams): RollResult {
  const r = rollSave({ modifier: params.fort ?? params.modifier ?? 0, actionPoint: params.actionPoint, dc: STABILIZE_DC })
  const ok = r.notes?.includes('sucesso')
  return { ...r, notes: [...(r.notes ?? []), ok ? 'estável' : 'perde 1 HP'] }
}

interface ComputerParams extends D20Params {
  /** Defeat Computer Security: nível de segurança. */
  security?: SecurityLevel
  /** Find File: tamanho do site. */
  site?: SiteSize
  /** DC explícito (substitui a tabela). */
  dc?: number
}

/**
 * Computer Use (Int). Com `security`: Defeat Computer Security — falhar por 5+
 * alerta o administrador; passar por 10+ vence as próximas checagens de
 * segurança do site na sessão. Com `site`: Find File.
 */
function rollComputerUse(params: ComputerParams): RollResult {
  const dc = params.dc
    ?? (params.security ? COMPUTER_SECURITY_DC[params.security] : undefined)
    ?? (params.site ? FIND_FILE[params.site].dc : undefined)
  const r = rollD20(params)
  if (dc === undefined) return strip(r)
  const res = vsDC(r, dc)
  const notes = [...(res.notes ?? [])]
  if (params.security || (params.dc !== undefined && !params.site)) {
    if (r.total <= dc - 5) notes.push('administrador alertado')
    if (r.total >= dc + 10) notes.push('vence as próximas checagens de segurança da sessão')
  }
  if (params.site) notes.push(`tempo: ${FIND_FILE[params.site].time}`)
  return { ...res, notes }
}

// ============================================================================
// Dano aplicado
// ============================================================================

interface DamageTarget {
  /** Damage reduction (subtrai de cada golpe). */
  dr?: number
  immunity?: string[]
  resistance?: Record<string, number>
}

interface ApplyDamageInput {
  type?: string
  target?: DamageTarget
}

function applyD20Damage(incoming: number, ctx: ApplyDamageInput): { final: number; notes: string[] } {
  let dmg = Math.max(0, incoming)
  const notes: string[] = []
  const t = ctx.target
  if (!t) return { final: dmg, notes }
  if (ctx.type && t.immunity?.includes(ctx.type)) return { final: 0, notes: [`imune a ${ctx.type}`] }
  const res = ctx.type ? t.resistance?.[ctx.type] : undefined
  if (res) {
    dmg = Math.max(0, dmg - res)
    notes.push(`resistência ${res} a ${ctx.type}`)
  }
  if (t.dr) {
    dmg = Math.max(0, dmg - t.dr)
    notes.push(`DR ${t.dr}`)
  }
  return { final: dmg, notes }
}

// ============================================================================
// Bundle
// ============================================================================

const RULES: SystemRules = {
  roll(kind, params) {
    switch (kind) {
      case 'd20':
      case 'check':
      case 'ability':
      case 'skill':
        return rollCheck(params as unknown as D20Params & { dc?: number })
      case 'attack':
        return rollAttack(params as unknown as AttackParams)
      case 'save':
        return rollSave(params as unknown as SaveParams)
      case 'damage':
        return rollDamage(params as unknown as DamageParams)
      case 'massive-damage':
        return rollMassiveDamage(params as unknown as MassiveParams)
      case 'stabilize':
        return rollStabilize(params as unknown as StabilizeParams)
      case 'computer-use':
        return rollComputerUse(params as unknown as ComputerParams)
      default:
        return null
    }
  },
  applyDamage(incoming, target) {
    return applyD20Damage(incoming, target as ApplyDamageInput)
  },
}

/** Perícias do MSRD (ids canônicos; Craft/Knowledge/Perform/Profession têm especializações na ficha). */
export const D20_MODERN_SKILLS = [
  'balance', 'bluff', 'climb', 'computer-use', 'concentration', 'craft', 'decipher-script', 'demolitions',
  'diplomacy', 'disable-device', 'disguise', 'drive', 'escape-artist', 'forgery', 'gamble', 'gather-information',
  'handle-animal', 'hide', 'intimidate', 'investigate', 'jump', 'knowledge', 'listen', 'move-silently', 'navigate',
  'perform', 'pilot', 'profession', 'read-write-language', 'repair', 'research', 'ride', 'search', 'sense-motive',
  'sleight-of-hand', 'speak-language', 'spot', 'survival', 'swim', 'treat-injury', 'tumble',
] as const

export const d20Modern: System = {
  id: 'd20-modern',
  name: 'd20 Modern',
  ruleVersion: 'MSRD',
  attribution:
    'Contains material from the Modern System Reference Document by Wizards of the Coast, Inc., under the Open Game License v1.0a.',
  dicePresets: DICE_PRESETS,
  conditions: CONDITIONS,
  trackerFields: TRACKER_FIELDS,
  rules: RULES,
  npc: {
    family: 'd20',
    model: 'bab',
    skills: D20_MODERN_SKILLS,
  },
}
