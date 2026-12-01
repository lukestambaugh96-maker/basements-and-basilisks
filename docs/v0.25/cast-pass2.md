# Cast rework pass 2: six frontliners (1 Dec 2026, proposal)

Bram, Juniper, Mother Laurel, Vela, Zark and Arthur, from Luke's ideas of 1 Dec. Nothing is in the live config: run with `--preset cast2`. Rule each hero Approved, Rejected or with a note.

## House rules (Luke, 1 Dec)
- An ability does at most two things in its basic form. Paths can add a third.
- No Ward on a frontliner's ability unless Luke asks for it.
- One keyword per idea.

## Shared rules in this pass
- **Stagger (new keyword):** the foe can't act for a brief moment, and a cast it was charging is interrupted (it keeps part of the charge, like a Stun). It uses no Stun immunity, and gives no free crits (a Stun still does). Payoffs read "Staggered or Stunned".
- **Burn stacks for everyone:** each application lasts its own 3 seconds and they add up. Each source is credited its own stacks.
- **Rage:** each barbarian Rages on their own trigger with their own boost; no stacks. Half damage is Zark's alone. (Falcorn, Pillar and Durn are next.)

## The kits
**Bram, the Forge Cleric (tank)**
- **Forge Aura:** every 2s, each foe next to Bram gains 1 Burn per tier.
- **Hammer of the Forge:** strike for 3d8/tier + 2×WIS and Stagger (0.75 / 1 / 1.25s). His heal is gone.
- Paths: **Soul of the Forge** (aura reaches 2 squares), **Tempered Hammer** (the hammer also hits and Staggers every foe next to the target).

**Juniper: Restrain and its payoff (tank)**
- **Briar Form:** for each foe she Restrains, she gains 3d6/tier + CON bonus HP, and +2 AC while it lasts.
- **Entangle:** Restrain every foe next to her for 1.5 / 2 / 2.5s. No damage, no form on its own.
- Paths: **Bramble Guard** (Restrained foes that hit her take 1d6/tier + WIS thorns), **Bramble Stalker** (Entangle reaches 2 squares).

**Mother Laurel: the melee cornerstone (tank)**
- **Glaive Sweep:** her attacks hit every foe next to her. **Smite:** every 3rd attack Smites for 1d8/tier Radiant and heals her for the damage.
- **Garden of Faith:** the 3×3 squares around her bloom for 4 / 5 / 6s; allies standing in them heal 1d8/tier + CHA every second.
- Paths: **Warden** (Smites Restrain 1.5s), **Bruiser** (+20% attack speed).

**Vela: the Necrosis tank**
- **Ki:** when a foe with Necrosis hits her, she gains 1 Ki (max 5). Each Ki gives 2/tier HP regen per second for the fight.
- **Hand of Harm:** strike for 1d8/tier + 2×WIS and Stagger (0.5 / 0.75 / 1s), then drain the foe 3 times: each drain deals 1d6/tier, heals her that much and applies Necrosis (4s).
- Paths: **Plague Mask** (her attacks apply Necrosis 2s), **Hand of Mercy** (each drain also heals the lowest-HP ally for half).

**Zark: Rage on cast (tank)**
- **Rage:** whenever Zark casts, he Rages for 3 / 3.5 / 4s: half damage, and his attacks deal +1d6/tier.
- **Bear Roar:** Stagger every foe next to him (0.5 / 0.75 / 1s).
- Weakness: a Stun or Stagger before the Roar interrupts it.
- Paths: **Bear Totem** (Rage lasts 2s longer), **Wolf Totem** (while he rages, allies next to him attack 20% faster).

**Arthur: Alert (brawler)**
- **Alert:** he starts every fight with +100% attack speed and +50% move speed for 3s, and gets the burst again for 2s whenever he switches to a new target. Evasion removed (was 25%).
- **Sweeping Strike:** hit every foe next to him for 2d8/tier + 2×STR, and gain a 2d6/tier Ward per foe hit (Ward asked for by Luke).
- Paths: **Tripping Sweep** (the sweep Staggers 0.75s), **Initiative** (start every fight with a full charge).

**Board:** Garden of Faith draws as blooming squares; Forge Aura as a ring of embers around Bram; "Stagger", "Rage" and "Garden of Faith" callouts.

## Tuning
- **Bram:** a Burn every second made his damage 8.2/s; every 2s gives 6.8. The first hammer (2d8, 0.5–1s Stagger) did little; 3d8 with a longer Stagger made his cast worth 13–14 win points.
- **Juniper:** 2d6 bonus HP per foe left her cast worth 13; 3d6 makes it 28 and lifts her to 39%.
- **Laurel:** a 1d4 + CHA garden was worth 6 win points; 1d8 + CHA makes it 12–13 (a 5×5 garden added nothing more).
- **Vela:** 1 HP regen per Ki left her below the toughness band; 2 per Ki puts her at 292.
- **Zark:** no damage from the Roar leaves him at 1.5/s; +1d6/tier on attacks while raging gives 2.1.
- **Arthur:** losing 25% Evasion dropped him to 25%. A 2d8 sweep, 2d6 Ward per foe and a +100% burst bring him to 32%.
- **Found and fixed:** Stagger first borrowed the Stun rule that melee hits on a stunned foe always crit. That's hidden math, so Stagger gives no crits.

## Test results (tier 1, `jobs`, 400 fights; live → proposal)

| Hero | Win | Dies | Fight EHP | Damage/s | Ability off costs |
|---|---|---|---|---|---|
| Bram | 36 → 33% | 91 → 96% | 304 → 222 LOW | 2.1 → 6.8 HIGH | 23 → 13 |
| Juniper | 33 → 39% | 94 → 89% | 240 → 318 | 3.4 → 1.9 LOW | 27 → 28 |
| Mother Laurel | 32 → 37% | 94 → 88% | 264 → 299 | 4.1 → 3.0 | 28 → 13 |
| Vela | 37 → 37% | 89 → 83% | 300 → 292 | 4.2 → 3.9 | 26 → 21 |
| Zark | 41 → 43% | 91 → 87% | 287 → 245* | 5.4 → 2.1 LOW | 9 → 16 |
| Arthur | 36 → 32% | 92 → 95% | 256 → 223 | 5.5 → 6.3 | 20 → 32 |

*The bench's toughness number doesn't count Rage's half damage, so Zark's real toughness is higher than 245.

**Paths** (`paths`, party HP lost, tier 2 no path → path A / B): most paths are small. Vela's Plague Mask is the clear winner (47 → 39 regular, 13 → 9 bosses); Arthur's Initiative helps (23 → 18); Bram, Juniper, Laurel and Zark paths move party HP by 1–3 points.

**Whole runs** (300 per bot): seed 20000 never / sensible / engine 0 / 69 / 68% live → 0 / 64 / 68%; seed 21000 sensible / engine 60 / 63% live → 59 / 64%. Within noise across the two seed sets; turning Bram's rework off recovers about 3 points on the first set (he no longer heals).

**Nezznar boss check** (full party A / B / C): 81 / 75 / 50% live → 81 / 81 / 53%.

## Open points for Luke
- **Bram** lost his heal: toughness 222 (tank band 280–340) and damage 6.8 (band 3–5). He's now a damage tank. Options: accept, or give him a defensive piece (5e's Soul of the Forge is +1 AC).
- **Juniper and Zark** deal little damage (1.9 and 2.1). Juniper's payoff is toughness; Zark's Roar deals none. If you want them in the 3–5 band, the smallest fixes are Bramble Guard's thorns in her base kit, or damage on the Roar.
- **Most paths are small.** Worth a pass once the kits are approved.
- **Laurel's cast animation** is still her old strike; the garden itself draws on the board.
- **Falcorn, Pillar and Durn** need the new Rage.

## Reproduce
```
cd tools/testbench
node bench.js jobs bram juniper laurel vela zark arthur --n 400 [--preset cast2]
node bench.js castoff --n 150 [--preset cast2]
node bench.js buffs bram juniper laurel vela zark arthur --only stat,as --n 150 [--preset cast2]
node bench.js paths <hero> --n 200 --reps 2 --preset cast2
node bench.js bots bare sensible engine --n 300 --seed 20000 [--preset cast2]
node bench.js bosscheck --n 150 [--preset cast2]
```
