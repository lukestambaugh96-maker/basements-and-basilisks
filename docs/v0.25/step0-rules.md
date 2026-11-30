# Step 0: shared rules before the cast and item passes (30 Nov 2026)

Luke's order of work: **step 0 rules → cast rework → item rework → encounters.** Step 0 fixes the shared rules that kits and items both build on. It doesn't change any kit design or any item.

## The rules

| Rule | What changed | Where |
|---|---|---|
| **Casting pauses the attack timer** | A cast used to restart the attack timer. That gave hit-charged frontliners a hidden multiplier: more attacks meant more hits taken, which meant more casts, and each cast reset the timer early. Now the timer pauses for the wind-up and resumes where it left off. | `engine.js` `resolveCast`; `rules.charge.castResetsAttack` (false; true restores the old rule) |
| **Ability-size multiplier** | An ability that adds a modifier adds it ×1 / ×2 / ×3 / ×4 by ability size (Small / Medium / Big / Nuke). Attacks, passives (including passives that fire during a cast) and the d20 roll add it once. Only the modifiers the card's ability sentence prints are multiplied, so the card is the rule. | `behaviour.js` `abilityModMult`; `rules.abilityScores.abilitySizeMultiplier`; each hero's `abilityMods` in `heroes.config.json`; cards say `+ 2×WIS` |
| **Frontline and support attack dice down one size** | d10→d8, d8→d6, d6→d4 for every frontline and support hero (`benchJob`); d4s stay. **Vela is exempt:** she is already the lowest-damage frontliner, and her attack speed from Ki is her approved identity. | `heroes.config.json` `attack.dice` (15 heroes) |
| **Item lever menu** | Items may only change: on-hit dice, flat damage, key score, starting charge, charge rate, attack speed, HP, armour or resistance, regeneration. Evasion is rare (2 items at most). No bigger weapon dice, no cast dice, no pierce. | `rules.itemLevers`; `node bench.js levers` lists items outside the menu |

Card and UI changes: 26 hero cards now print the multiplied modifier (`+ 2×CHA`, `+ 3×STR`, ...); stat tooltips say "This hero's ability adds it ×N"; the in-game Rules page has an "Abilities & Attacks" entry.

### Abilities that add a modifier the card doesn't print (stay ×1)
Corvin (DEX), Juniper (CON), Laurel (STR), Morel (CON), Naill (DEX), Nettle (CHA), Thia (WIS), Toot (CHA), Tova (WIS), Velith (DEX), Zoe (INT). The cast pass should either print these on the card (and add them to `abilityMods`) or remove them.

## Item lever check (no items changed)
`node bench.js levers`: 37 items, 10 outside the menu.

| Outside the menu | Items |
|---|---|
| Bigger weapon dice | +1 Weapon, Sun Blade, Holy Avenger |
| Cast dice | Staff of Power, Robe of the Archmagi |
| Pierce | Bodkin Quiver, Quicksilver Vial, Vorpal Blade |
| Special effects | Cloak of Arachnida (poison on attacks), Cloak of Invisibility (start in Stealth, first 2 attacks miss) |

Evasion: 5 items (Elven Cloak, Cloak of Evasion, Cloak of Arachnida, Cloak of Displacement, Cloak of Invisibility) against a limit of 2.

## Test results (same seeds, old vs new)

Whole runs. Act 1 = 300 runs per bot (seed 20000); Acts 2–3 = conditional clear of entrants (120 / 100 parties).

| | Never buys | Sensible | Engine |
|---|---|---|---|
| Act 1 cleared, before | 0% | 61% | 60% |
| Act 1 cleared, after | 0% | 66% | 66% |
| Act 2 clear (of entrants), before → after | 0 → 0% | 60 → 59% | 55 → 48% |
| Act 3 clear (of entrants), before → after | 0 → 0% | 62 → 64% | 50 → 53% |
| All three acts, before → after | 0 → 0% | 21.8 → 26.3% | 16.3 → 18.2% |

Each rule switched off on its own (Act 1 cleared, sensible / engine): pause off 64 / 67, multiplier off 62 / 63, dice trim off 67 / 64. Each rule moves Act 1 by about ±3 points, the size of the run-to-run noise.

**Nezznar boss check (A / B / C):** 83 / 77 / 40% → **78 / 72 / 35%**. Balanced teams (frontliner + damage + support) fell more: 96 / 88 / 58% → **84 / 76 / 51%**. Without the dice trim the boss check is 81 / 76 / 40% (balanced 91 / 89 / 55%), so the trim causes most of the drop and the pause some of it: frontliners and supports swing less in the long boss fight. **Flag for the cast pass:** a balanced team's lead over a team without support shrank from 18 to 8 points on A. Supports need their power in their ability, not their swing.

**What the levers are worth now** (`buffs`, items removed, win % points added):

| | Speed +30%, frontliners | Speed +30%, supports | Key +3, frontliners | Key +3, supports |
|---|---|---|---|---|
| Before | +5 | +3 | +7 | +1 |
| After | +2 | +5 | +6 | +5 |

Attack speed is worth less on frontliners and key score is worth more on supports, which is the direction step 0 aimed for. Per-cell noise is about ±3 points.

## Reproduce
```
cd tools/testbench
node bench.js bots bare sensible engine --n 300 --seed 20000
node bench.js act2 frozen sensible engine --n 120
node bench.js act3 frozen sensible engine --n 100
node bench.js bosscheck --n 150
node bench.js buffs gilthrax bram dane juniper laurel corporal_tobbin lady_malice zoe rosalind faelan saint jamison --only stat,as --n 80
node bench.js levers
# one rule off:  --edits "rules.charge.castResetsAttack=true"
#                --edits 'rules.abilityScores.abilitySizeMultiplier={"small":1,"medium":1,"big":1,"nuke":1}'
```
