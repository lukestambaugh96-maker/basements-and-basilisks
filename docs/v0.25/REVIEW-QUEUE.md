# Review queue (replaces the claude.ai review page outside claude.ai)

Add one entry per proposal. Luke rules: **Approved**, **Rejected**, or a note. Newest first.

## Waiting for Luke
| Item | Proposal | Doc | Ruling |
|---|---|---|---|
| Cast pass 2 (9 heroes) | Bram, Juniper, Mother Laurel, Vela, Zark, Arthur; Rage for Falcorn, Pillar, Durn; Stagger keyword; Burn stacks (`--preset cast2`) | cast-pass2.md | |
| Cast pass 2 paths | Rewrite pitched (most paths test flat) | session-recap-2026-11-30-to-12-01.md | |
| Cast pass 1 leftovers | Kaska (pending), Rico (paused: control payoff idea) (`--preset cast1`) | cast-pass1.md | |
| Act 1 encounters | Encounter pass 1 (called good to go 26 Nov; card never ruled) | encounter-pass1.md | |
| Act 1 boss | Nezznar as the single boss / Act 2 check (called good to go; card never ruled) | nezznar-boss.md | |

## Ruled (1 Dec)
| Item | Ruling |
|---|---|
| Sir Dane, Gilthrax, Lady Maim, Leagues, Nettle (cast pass 1) | **Approved, live.** Lady Maim keeps Blood Tithe as is. Nettle adds 1 stacking Burn per attack on a Hexed foe. Gilthrax's feature reads Action Surge (Dragon Breath). |
| Damage targets | Raised: tanks 3–5, brawlers/attackers 5–6, casters 5.5–6.5. Enemy damage rises in the encounter pass. |
| House rules | Abilities do at most two things in their basic form; no Ward on frontliner abilities unless asked; one keyword per idea; class features keep their class keyword. |
| Hooks | Every hero needs a "YES!" hook (`hook-audit.md`). |

## Ruled (30 Nov)
| Item | Ruling |
|---|---|
| Step 0 rules: cast pauses the attack timer; ability-size modifier multiplier (×1/×2/×3/×4, card-printed modifiers only); frontline/support attack dice one size down (Vela exempt); item lever menu | Shipped (`step0-rules.md`). Act 1 bots 0 / 66 / 66% (was 0 / 61 / 60); all three acts sensible 26.3% (was 21.8), engine 18.2% (was 16.3); Nezznar A/B/C 78 / 72 / 35% (was 83 / 77 / 40); balanced teams fell more (84 / 76 / 51, was 96 / 88 / 58), flagged for the cast pass. |

## Ruled (28 Nov)
| Item | Ruling |
|---|---|
| 48-hero roster expansion (25 planned heroes — kits, names, pronouns & art briefs) | Locked in (`docs/v0.25/roster-expansion-48.md` + `docs/hero_cast_class_ancestry.csv`): all 25 heroes named, pronouns & low-poly art briefs finalized (incl. Colony melee Smoker Flail, Burbrax Brass Dragonborn, Leagues Sea Elf, Petra black/platinum no cape, Orlo missile-head hat, Vela embalmed arm); 7 extra summon/form assets tracked. Phase 2 testbench implementation awaits go-ahead. |

## Ruled (27 Nov — session 2)
| Item | Ruling |
|---|---|
| Act 1 shop rarity curve + Nezznar C tightening (Midpoint 1) | Locked in: Act 1 `rarityWeights` tightened (`90/10/0` → `75/25/0` → `55/40/5` → `40/50/10` → `30/50/20` → `25/50/25`), Nezznar Web `castSeconds: 7 → 6` (zero HP inflation). Nezznar A/B/C **84 / 79 / 38%** (balanced 95/86/48%), bots **0 / 53 / 60%**. Act 1 replay checks verified (`placement` 97% vs 38% Best/Worst, `castoff` all 22 heroes +10 to +42 pts, `luck` 11% coin flips / 4% upset / 4% rescue). |
| Items rework (3-tier stat-based pool) | Locked in (`config/items.config.json`, `Uncommon 8g` ×12 / `Rare 15g` ×12 / `Epic 24g` ×7; class items on hold for Act 1; `Staff of Power` `+1d8` applies to any casted ability — damage, heal, Ward, Wild Shape). All 31 items positive; `bare` 0% / `sensible` 51% / `engine` 62%; `prototype2` 47.0% exact. |
| Attack growth + Act 1 encounter buff | Locked in: `attackGrowth.extraDicePerTier = 1` (martials match ×1.5/×2/×2.5 EHP & DPS; Casters glass-cannon ×3.24 DPS); `enemyScale` `+12% AS / ×1.12 dmg / ×1.0 HP` + Nezznar Web `8d6+10` → bare 0% (F3), sensible 54%, engine 65%, Nezznar A/B/C 81/77/37% |
| Batch 4 (Juniper, Kaska — Wild Shape) | Locked in (generalized no-timer bonus HP bar `enterWildShape`/`endForm`; Juniper Briar Form; Kaska Moon Beast + T2 `startInForm` Panther/Dire Bear). Completes all 22 active heroes. |
| Batch 3 (Gains, Rosalind, Jamison, Saint) | Locked in (Gains Arcane Recovery + gold-on-beam-hit; Rosalind Dissonant Whispers + Bardic Inspiration die; Jamison `range: 1` Mace + Emboldening Bond sharing + Unity of Peace CD; Saint Mirror Doubles + Evasion + Trickster's Escape CD) |
| Cinder (batch 3) | Locked in (Metamagic Twin Spell at 4 SP via Fire Bolt; **Scorched Earth** / **Living Flame**; non-stacking burning ground tiles) |
| Batch 2 (Lorcan, Corvin, Velith, Nettle, Lumen) | Locked in (Lumen Path A named **Searing Light**; Lorcan fast-bow `1d6` @ `1.15s`, DEX 14) |
| Ranger `Favored Foe` + `Hunter's Mark` pure tag; Warlock `Pact` + `Hex` pure tag | Decided & locked in (`CLASS_KW` updated) |
| Barbarian Rage unlimited + clean card math (Zark `1 HP/2s` no tier scale; Pillar pure-dice `2d6` Maul + `1d4`/tier splash + Rage-tied T2 paths) | Locked in |
| Hidden `speedScaling` stripped to `1.0` cast-wide; base attack speed echoes kit goals | Decided & locked in |
| Shared `actionSurge()` with loop guard; Velith Sneak Attack `force` bypass | Locked in |

## Ruled (27 Nov — session 1)
| Item | Ruling |
|---|---|
| Enemy buff | Applied: enemies attack 5% faster (Luke asked for a small buff) |
| Batch 1 (Gilthrax, Zoe, Laurel, Pillar, Zark, Naill) + Sir Dane | Locked in |
| Wallaby | Locked in (Pickpocket gold-only for now) |
| Faelan, Bram, Arthur (kit + paths) | Locked in |
| Class feature rules, card-writing rule, Smite definition, Ki never spent, scaling = run-long | Decided |
| Evasion stat with a hard cap; Arthur lower AC | Decided |
