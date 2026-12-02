# Basements & Basilisks v0.25 — Act 2 (White Plume Mountain) + Class Boons & Homebrew Pass 2 (Polished)

**Date:** 2026-11-28  
**Status:** Calibrated in `tools/testbench/` (`act2.config.json`, `progression.config.json`, `act2.js`, `bench.js`).  
**Invariants verified:** `prototype2` **47.0% exact** · Act 1 `bots` unchanged (`0% / 58% / 56%` on seeds `20000–20099`).

---

## 1. Systems Built & Tested

| System | Files | Locked Rules |
| :--- | :--- | :--- |
| **Gold-Gated Rousing** | `act2.js`, `act2.config.json` | Post-Nezznar (`+75g`, avg `94–108g` entering): offers **4th Party Slot (`55g`)**, **1 Epic/Legendary Item (`24–34g`)**, **1 Rare/Epic Homebrew (`18–28g`)**, plus T1/T2 hero shop. High-economy runs can buy all three. |
| **Tier 2 → Tier 3 (`25g`)** | `act2.js`, `progression.config.json` | Act 2 shops offer **T2 (`25g`)** heroes (`55% → 85%`; owned T2 heroes always roll as T2). Buying a T2 copy upgrades **`T2 → T3`** and unlocks a **Class Boon** (36 total, 3/class; Multiclass adds the second class's boons). |
| **Homebrew Bar (4 Slots)** | `progression.config.json` | **20 party-wide rules** across Feature (8), Stat (4), Economy (3), Status (3), Wildcard (2). Priced `Uncommon 10g / Rare 18g / Epic 28g`, **capped at 4 slots**, sellable at `66%` (`85%` with *Guild Discount*) to pivot. Run-long scalers cap per fight won. |
| **Legendary Items (6) & Churn** | `progression.config.json` | 6 Legendaries (`34g`): *Holy Avenger*, *Belt of Storm Giant Strength*, *Robe of the Archmagi*, *Cloak of Invisibility*, *Vorpal Blade*, *Ring of Regeneration*. Bots sell Act 1 Uncommons (`66%` refund) to equip upgrades. |
| **White Plume Mountain** | `act2.config.json` | 12 White Plume enemies + **Blackrazor (Act 3 Gate Boss)**, 5 8×8 South-vs-North maps (incl. `s` Steam Vents), 5 procedural encounter tiers testing AC/SR splits, anti-heal Necrosis, Evasion/Pierce, AoE spread, and kill-snowball (`enemyScale`: `1.0× dmg / +4% AS / 1.0× HP`). |

---

## 2. Calibrated Benchmarks (Post-Polish Pass 2)

### 2.1 Act 2 Whole Runs (`node bench.js act2 --n 150 --seed 20000`)
*150 Act-1-winning parties per bot. `Act2 Win` = conditional clear % of Act 2 entrants; `A1+A2` = cumulative 2-Act clear.*

| Bot | Act 2 Win | A1+A2 | Med End | F1 | F2 | F3 | F4 | F5 | Blackrazor | HP Lost | Sz@F5 | T3@F5 | HB@F5 | Exit Gold |
| :--- | --: | --: | :--- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| **Act 1 frozen** *(buys nothing)* | **0%** | **0%** | fight 2 | 65% | 15% | 26% | 6% | 100%* | **0%** | 84% | 3.0 | 0.0 | 0.0 | — |
| **Buys sensibly** | **56%** | **32%** | cleared | 100% | 88% | 88% | 74% | 73% | 93% | 56% | 4.0 | 1.4 | 3.7 | 119g |
| **Builds engine** | **49%** | **31%** | boss | 99% | 84% | 88% | 62% | 74% | 87% | 57% | 4.0 | 1.2 | 3.6 | 117g |

*\*Only 1 of 150 `frozen` runs even reached F5 (and died to Blackrazor at 0%). Note: Act 1 `BOTS.engine` enters Act 2 ~13g poorer (`94g` vs `107g`) and with an all-melee draft that White Plume's AC/cleave/Necrosis punishes unless rebuilt.*

### 2.2 Blackrazor Act 3 Gate (`bosscheck2`, `n=80`, 3 replays)
*Measured at `1.06× / +8% AS` (and `0.94× / +0% AS` in parentheses; locked midpoint `1.0× / +4% AS` sits right between them).*

| Party Variant | Win (`1.06× / +8%` · `0.94× / +0%`) | HP Lost | Verdict |
| :--- | :---: | --: | :--- |
| **A:** 4 heroes, 3 T3 + Boons + HB | **95%** *(100%)* | 40% | Maxed Act 2 build crushes Blackrazor |
| **B:** 4 heroes, 1 T3 + Boons + HB | **68%** *(81%)* | 66% | Standard Act 2 build clears reliably |
| **T:** 3-Tall (3× T3 + Boons + HB) | **70%** *(72%)* | 65% | **3-Tall & 4-Wide are neck-and-neck** |
| **C:** Act 1 party (3× T2, 0 T3, 0 HB) | **0%** *(4%)* | 100% | Hard gate: un-upgraded Act 1 teams cannot coast |

### 2.3 Polish Pass 2 Ablations (`homebrewoff` & `boonoff`, 2 replays each)

#### `homebrewoff` (`395` fights) — **`+19 pts` Full-Bar Lift (`87% → 68%`, ZERO Negative Rules)**
| Homebrew | Cat | Rar | Before | After | Key Change |
| :--- | :--- | :--- | --: | --: | :--- |
| **Caustic Brew** | Status | Uncommon | `0` | **`+17`** | First hit applies `2` Poison; death spreads full stacks (`min 4`) to adjacent foes |
| **Quartermaster's Ledger** | Economy | Epic | `+9` | **`+14`** | Recomputes STR pen after key-stat bump |
| **Pack Hunt** | Feature | Uncommon | `+1` | **`+12`** | `+1d8` bonus dmg + `+15%` AS vs Marked/Hexed foes |
| **Wildfire Pitch** | Status | Epic | `-1` | **`+12`** | All party abilities apply `3` Burn; `+3`/s, `+1s`, `2d6` burst on apply |
| **Heavy Metal** | Stat | Uncommon | `+9` | **`+7`** | Steady |
| **Quickdraw** | Stat | Uncommon | `+2` | **`+6`** | `+30` start Charge & `+10%` Cast Rate (`14+` CHA) |
| **Shared Leylines** | Feature | Rare | `+11` | **`+6`** | Steady |
| **Keen Mind** | Stat | Rare | `+1` | **`+5`** | `+3` d20, `+20%` Cast Rate, `+1d6` cast die (`14+` INT/WIS) |
| **Bounty Board** | Economy | Rare | `+1` | **`+5`** | `+6g` Elites / `+25g` Bosses; `+2` base flat (`+2/20g`, max `+10`) |
| **Guild Discount** | Economy | Uncommon | `0` | **`+5`** | First `2` rerolls free, `85%` sell-back, `+15%` AS for `5s` |
| **Iron Constitution** | Stat | Rare | `+18` | **`+5`** | Trimmed `12 → 8` HP/CON mod so it no longer eclipses Epics |
| **Crusade Banner** | Feature | Epic | `+7` | **`+4`** | Steady |
| **Miracle Hour** | Feature | Epic | `-1` | **`+2`** | Now fires on Cleric first cast + CD (`3d8` Ward + Adv + `+20` Charge) |
| **Salt the Wound** | Status | Rare | `+1` | **`+2`** | `+35%` control duration + `+2d6` vs controlled foes |

#### `boonoff` (`274` fights) — **`+5 pts` Overall Single-Boon Lift (up from `+3` even at `88%` ceiling)**
Top risers after Polish Pass 2: **Font of Magic (`0 → +17`)**, **Frenzy (`0 → +13`)**, **Weapon Mastery (`0 → +10`)**, **Colossus Slayer (`0 → +8`)**, **Assassinate (`-3 → +6`)**, **Signature Spell (`+2 → +4`)**, **Aura of Courage (`0 → +3`)**, **Primal Strike (`0 → +2`)** (alongside Pass 1 leaders **Sacred Flame `+17`**, **Prey Seeker `+14`**, **Flurry of Blows `+14`**, **Font of Inspiration `+13`**).

---

## 3. Ready for Act 3 (The Hells)

Measured Act 2 exit state (`~119g`, `4` heroes, `~2.4` T3 after Campfire, `3.7` Homebrews, `~1` Legendary + `~3` Epics) gives us a clean real-data anchor for **Act 3: The Hells** (`T3 → T4` at `35g` + **Epic Boons**, `act2_frozen 0%`, **Asmodeus / Orcus / Tiamat**).
