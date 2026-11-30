# @lippelt/srd-d20-modern

Módulo d20 Modern para [`@lippelt/srd-core`](../core).

> d20 Modern é trademark da Wizards of the Coast. Mecânica derivada do **Modern System Reference Document (MSRD)** sob a **Open Game License v1.0a**. Resumos de condições são paráfrases próprias; nenhum texto do livro é reproduzido.

## O que inclui

- **9 presets de dados** — d20, Action Point (1d6), d4–d12, 2d6, d%.
- **24 condições** do Character Condition Summary (Flat-Footed, Disabled, Dying, Stable, Cowering, Pinned…).
- **9 campos de status** — Defense, Fort, Ref, Will, BBA, Massive Damage Threshold, Action Points, Wealth, Reputation.
- **Regras automatizadas:**
  - `roll('d20'/'check'/'ability'/'skill', { modifier, actionPoint?, dc? })` — `actionPoint: true` soma 1d6.
  - `roll('save', { modifier, dc, actionPoint? })` — 20 natural passa, 1 natural falha.
  - `roll('attack', { modifier, targetDefense | targetAC, critRange?, confirm? })` — ameaça na faixa e rola a confirmação.
  - `roll('damage', { count, sides, modifier, critMultiplier? })` — crítico multiplica dados e modificador.
  - `roll('massive-damage', { damage, threshold, fort, hpAfter? })` — golpe acima do threshold (sem derrubar) pede Fort CD 15; falha → −1 HP.
  - `roll('stabilize', { fort })` — morrendo: Fort CD 20 por rodada.
  - `roll('computer-use', { modifier, security? | site? | dc? })` — Defeat Computer Security (20/25/35/40; falhar por 5+ alerta o administrador; passar por 10+ vence as próximas checagens) e Find File (10/15/20/25 por tamanho do site).
  - `applyDamage` — imunidade, resistência por tipo e DR.
- **Tabelas e helpers:** `COMPUTER_SECURITY_DC`, `FIND_FILE`, `DEGRADE_PROGRAMMING`, `COMPUTER_USE_DC`, `MASSIVE_DAMAGE_DC`, `STABILIZE_DC`, `NONLETHAL_DC`, `abilityMod`, `actionPointsPerLevel`, `massiveDamageThreshold`.
- **Geração de NPC** — `family: 'd20'`, `model: 'bab'`, 41 perícias do MSRD.

Os DCs de Defeat Computer Security são os mesmos do perfil `d20modern` do [rpgterm-engine](https://www.npmjs.com/package/rpgterm-engine).

## Uso

```ts
import { register } from '@lippelt/srd-core'
import { d20Modern } from '@lippelt/srd-d20-modern'

register(d20Modern)
d20Modern.rules!.roll!('computer-use', { modifier: 8, security: 'average' })
```

Rolagens são determinísticas em teste via `setRoller` / `resetRoller`.

## Licença

[MIT](LICENSE) (código). Conteúdo do MSRD sob OGL 1.0a.
