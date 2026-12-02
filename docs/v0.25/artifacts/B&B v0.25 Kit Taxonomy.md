# B&B v0.25 Kit Taxonomy

Nov 30, 2026 · @Luke

## How to read this

This is a taxonomy, not a change list: nothing in the build was edited. Each kit is read from the uploaded v0.25 build (card text and config), and each damage shape comes from the hero potential test (48 heroes, 16 real fights each, Acts 1–3).

- **Damage shape** = where most of the hero's damage actually comes from in fights: basic attacks, ability, class feature procs, burn/poison/bleed, or summons; whether it lands on one foe or several; and whether it builds or fades over a fight.
- **Power fantasy** = the feeling the kit promises the player when it works.
- **Act 3 stack** = what the hero would ideally pile up to become a serious late-run threat, in priority order. It names the ideal stat even where no item gives it yet. Where the test showed a clear best boost, that's noted.
- Boost results within about ±5% are noise. Supports and casters look worse at damage boosts partly because casting more means attacking less.

## Overlapping kits and how to pull them apart

Eight clusters share a verb, a target rule and a payoff closely enough that a player wouldn't notice a name swap. Each recommendation keeps the class feature and changes who the hero targets, when they trigger, the shape of the effect, or its cost.

| Cluster | Heroes | What they share | Recommended split (proposed) |
| --- | --- | --- | --- |
| Dodge duelists | Arthur, Rico (closest pair in the data) | Melee, single target, basic-attack damage; a defensive cast that adds Evasion and Taunts; dodging pays them back | **Arthur** keeps "dodge → strike back": every point of Evasion is offense. **Rico** drops Evasion and becomes the isolation duelist: Taunt one foe, pull it out of its group, and his Sneak Attack only fires while the two are alone. One wins by being missed, the other by picking the fight. |
| Divers to the backline | Falcorn, Petra, Kaska, Velith, Naill (Step of the Wind) | All jump to the farthest, rearmost or lowest-HP foe | Give each dive a different job. **Falcorn**: chain kills (already, via Apex Predator). **Petra**: knock the target back toward her team (a pick tool). **Kaska**: land and protect herself (form HP). **Velith**: only dives on wounded foes (executes). **Naill**: drop Step of the Wind's leap for a mobility payoff that isn't a dive, such as dashing between Marked foes. Five heroes on one verb crowds the shop. |
| Hex blasters | Nettle, Leagues, Malthrax | Cast applies Hex and deals one burst of magic damage; Pact rewards hitting Hexed foes; two get a Ward | Split by what Hex does. **Nettle**: Hex is a fuse (things explode on death, spread fire). **Leagues**: Hex is a leash (push, pull, restrain; control, not damage). **Malthrax**: Hex is a blood debt (lifesteal and getting stronger while hurt). Then pull back Leagues' damage dice and Nettle's Ward so each kit does one thing. |
| Precision archers | Suna, Maxim (and Lumen in the data) | One big single-target shot as the ability; both have AC shred on a path; DEX scaling | **Suna** becomes the slow, patient sniper: fewer, bigger shots, and Ki makes the next shot stronger the longer she waits. **Maxim** becomes the volume archer: many bolts, his Action Surge every Nth bolt. Remove AC shred from one of them (keep it on Maxim's Bursting Arrow). |
| Taunt + Ward tanks | Sir Dane, Gilthrax, Sister Victory | Cast taunts, then gains a Ward | **Dane**: taunt one foe (a duel, already). **Gilthrax**: no taunt; he gets hit because his Ward invites it, and he pays back on Ward break. **Sister Victory**: area control (Slow, Weaken) instead of Taunt, so she holds ground rather than attention. |
| Ward + Evasion on the frontmost wounded ally | Saint, Ylowyn (and Nix's Ward) | Same target rule, same two buffs | **Saint** keeps decoys: the Mirror Double takes the hits, no Evasion. **Ylowyn** keeps Evasion and Disadvantage ("make them miss"). **Nix** keeps charge theft and Ward-stripping, drops the ally Ward, and becomes the anti-caster. |
| Attack-speed buffers | Hewitt (Overclock), Corporal Tobbin (Over the Top), Rosalind (Heroism) | Each hands an ally about +20–35% attack speed plus a little charge or Ward | **Hewitt** buffs stats and stops Fizzles: he fixes one carry's dice. **Tobbin** buffs AC and SR for the whole front line: he's a wall. **Rosalind** debuffs foes and powers casts with Inspiration: she sets up spells. Only Hewitt keeps attack speed. |
| Heal-the-lowest frontliners | Bram, Vela, Mother Laurel | Melee healers who heal the lowest ally off their cast | **Bram**: big single heals (the classic cleric). **Vela**: heals by draining foes, and her cast blocks enemy healing. **Laurel**: heals only adjacent allies, so she rewards tight formations. Laurel's adjacency rule is the clearest identity; make Bram's and Vela's target rules as sharp. |

The identity-swap test from the design rules flags Arthur/Rico, Suna/Maxim and the three Hex blasters hardest. Fix those three first.

## Every kit

The table runs by job, then name. The Act 3 stack is in priority order, and a bold first item is the boost that measured strongest for that hero.

| Hero | Class · job | Damage shape (measured) | Power fantasy | Act 3 stack (ideal) |
| --- | --- | --- | --- | --- |
| Pillar | Barbarian (Zealot) · Brawler | Ability 51%, hits several foes (87%), builds over the fight (×1.6), bursty | The slow giant whose quake flattens the whole crowd | **Attack speed**, then STR, then CON/HP (more hits taken = more Rage) |
| Petra | Paladin (Bahamut) · Brawler | Attacks 44% / ability 40%, single target, bursty | Dragon-knight lance charge that picks off the backline | STR, then charge rate (kill refunds chain charges). Barely reacts to any boost: no scaling hook yet |
| Kaska | Druid (Moon) · Brawler | Attacks 58% + on-hit 13%, mixed | Shapeshifter who pounces, mauls, and heals the party with every hit | CON (form HP), then attack speed (heal-on-hit), then STR |
| Father Gorr | Cleric (War) · Brawler | Spiritual Weapon 40% + attacks 34%, hits several foes (88%) | War priest whose every swing echoes on the farthest foe | **Attack speed** (+30% damage, +49% Ward), then charge rate, then STR |
| Malthrax | Warlock (Hexblade) · Brawler | Ability 47% / attacks 41%, fades late | Blood-drinking hexblade who gets scarier as he bleeds | **Attack speed**, then on-hit dice, then CHA |
| Burbrax | Monk (Drunken Master) · Brawler | Attacks 39% / ability 34% / burn 15% | The drunk no one can hit, who burns everyone who tries | Evasion, then **charge rate**, then attack speed, then CON |
| Colony | Ranger (Swarmkeeper) · Brawler | Hits several foes (49%), builds over the fight (×1.4) | The swarm that slows and stings everything Marked | **Attack speed** (+37%), then charge rate, then starting charge |
| Arthur | Fighter (Battle Master) · Brawler | Attacks 61%, single target, steady | Nothing touches him, and every miss turns into a riposte | Evasion, then attack speed, then STR |
| Rico | Rogue (Swashbuckler) · Brawler | Attacks 64%, single target, steady | The swashbuckler who wins every one-on-one | **Attack speed** (+23% damage, +79% Ward), then on-hit dice, then DEX |
| Wallaby | Rogue (Thief) · Attacker | Attacks 49% / ability 29%, single target | The knife-thrower who punishes whatever the team hits | **On-hit dice** (+25%), then attack speed, then charge rate, then DEX |
| Lorcan | Ranger (Hunter) · Attacker | Attacks 64% + Favored Foe procs 28%, single target, builds | The marksman whose Marked prey always dies | **Attack speed** is the only boost that moves him. Ideal: WIS for his Mark dice |
| Naill | Monk (Open Hand) · Attacker | Attacks 53%, single target, builds (×1.5) | The flurry that speeds up the longer he fights | **Attack speed**, then on-hit dice, then HP or Evasion (dies in 52% of fights) |
| Nettle | Warlock (Fiend) · Attacker | Attacks 46% / ability 27% / burn 11%, single target | The curse that spreads hellfire through the enemy | **On-hit dice**, then attack speed, then starting charge, then CHA |
| Lumen | Warlock (Celestial) · Attacker | Attacks 53%, line beam hits several foes (40%) | The radiant beam that heals allies as it burns foes | **Attack speed**, then charge rate, then flat attack damage (Radiant ignores armor) |
| Velith | Rogue (Assassin) · Attacker | Attacks 56% / ability 26% / poison 14%, bursty | The assassin from the shadows who executes the weak | **Charge rate**, then attack speed, then DEX, then HP or Evasion |
| Corvin | Ranger (Gloom Stalker) · Attacker | Attacks 46% / ability 31% / on-hit 16%, front-loaded | The ambusher who wins the fight in its first seconds | **On-hit dice** (+24%), then ability dice, then a bigger weapon die, then starting charge |
| Thia | Druid (Wildfire) · Attacker | Hits several foes (88%), burn 32% | The flaming squirrel that sets the battlefield alight | Charge rate, then **attack speed**. Ideal: Burn strength |
| Tova | Ranger (Beast Master) · Attacker | Falcon 47% / attacks 45%, single target | The falconer whose bird dives on the Marked | **Attack speed**, then starting charge, then on-hit dice. Ideal: Falcon HP and WIS |
| Leagues | Warlock (Fathomless) · Attacker | Attacks 44% / ability 39% | The tentacles that drag foes where they want them | Attack speed, then CHA, then charge rate |
| Moxie | Bard (Swords) · Attacker | Ability 55%, hits several foes (57%) | The juggler whose blade vortex shreds a crowd | **Starting charge**, then charge rate, then ability dice, then DEX |
| Maxim | Fighter (Arcane Archer) · Attacker | Attacks 63%, single target | Twin crossbows firing an endless volley | **Attack speed** (+25%), then DEX (+20%), then charge rate, then flat damage. Best all-round responder |
| Suna | Monk (Kensei) · Attacker | Attacks 57% / ability 33% | The kensei who ends a foe with one perfect arrow | **Attack speed** (+23%), then DEX, then a bigger weapon die |
| Falcorn | Barbarian (Wildheart) · Attacker | Attacks 44% / ability 40%, builds (×1.4) | The dive-bomber chaining kills across the backline | Charge rate (kill refunds), then STR, then attack speed. Weak responses overall |
| Orlo | Wizard (Evocation) · Caster | Ability 81%, hits several foes (53%), builds (×1.7) | The missile storm that grows with every cast | **Charge rate**, then INT |
| Bellin | Wizard (Necromancy) · Caster | Ability 64% + Homunculus 27%, hits several foes (70%) | The necromancer whose creature grows from every death | **Charge rate**, then ability dice, then INT |
| Cinder | Sorcerer (Draconic) · Caster | Attacks 43% / ability 41%, hits several foes (43%), builds (×1.9) | The sorcerer whose flames escalate all fight | CHA, then on-hit dice, then charge rate, then starting charge |
| Gains | Wizard (Transmutation) · Caster | Ability 80%, single target | The giant gold-powered beam | **Charge rate**, then INT, then gold held (Compound Interest) |
| Chuk | Sorcerer (Wild Magic) · Caster | Ability 71%, hits several foes (71%) | The wild mage betting on chaos | **Charge rate** is the only boost that moves him |
| Morel | Druid (Spores) · Caster | Poison 58%, hits several foes (78%), builds | The spore garden that slowly poisons the field | Nothing measured moves his damage. Charge rate helps his healing path. Ideal: pod count and Poison strength |
| Gilthrax | Fighter (Eldritch Knight) · Frontline | Attacks 79%, bursty on Ward break | The dragon on his hoard: more treasure, more power | **Number of items held** (any item), then CON |
| Sir Dane | Paladin (Devotion) · Frontline | Attacks 52% + Smite procs 48%, builds hardest in the cast (×2.8) | The knight in a duel whose Smite grows all run | **Attack speed** (+34%), then on-hit dice, then CHA |
| Juniper | Druid (Land) · Frontline | Attacks 50% / ability 32%, front-loaded | The briar wall that roots the enemy in place | CON (form HP), then attack speed, then charge rate, then WIS |
| Zark | Barbarian (Totem) · Frontline | Ability 68%, hits several foes (78%) | The rager who shrugs off every hit | CON and HP (Rage healing), then AC/SR. Reacts to no damage boost |
| Mother Laurel | Paladin (Ancients) · Frontline | Ability 62%, single target, front-loaded | The glaive warden who heals everyone beside her | **Ability dice** (+30% healing), then charge rate, then a bigger weapon die, then STR |
| Durn | Barbarian (Battlerager) · Frontline | Attacks 42% / bleed 27% | The spiked dwarf: hit him and bleed | AC (thorns = AC÷8), then CON, then on-hit dice, then attack speed |
| Corporal Tobbin | Bard (Valor) · Frontline | Attacks 55%, single target | The sergeant who holds the line and rallies the team | CHA (Ward), then CON, then charge rate |
| Vela | Monk (Mercy) · Frontline | Ability 51%, single target, front-loaded | The plague doctor who heals by draining foes | Attack speed (Ki builds faster), then ability dice, then WIS |
| Sister Victory | Paladin (Conquest) · Frontline | Ability 50%, hits several foes (47%), front-loaded | The conqueror who grows from every kill in her aura | Kills inside her aura (a team stat), then CON, then ability dice, then charge rate |
| Bram | Cleric (Life) · Frontline | Basic attacks are 98% of his damage; healing is his job | The dwarf who won't let anyone die | WIS (heal size), then AC/HP (more hits taken = more charge), then ability dice |
| Faelan | Wizard (Abjuration) · Support | Ward is her output | The shield that catches every blow | INT (Ward size), then charge rate |
| Brother Jamison | Cleric (Peace) · Support | Healing and bond sharing are his output | The peacemaker who spreads every heal to the whole bond | CHA, then items that buff bonded allies (bond copies them) |
| Zoe | Fighter (Rune Knight) · Support | Supplies are her output | The quartermaster who arms the whole party | Starting charge, then charge rate, then INT, then ally item count (more dice per supply) |
| Toot | Bard (Creation) · Support | Coin Soldiers 60% of his damage | The showman whose golden army keeps growing | **Charge rate**, then CHA, then starting charge |
| Saint | Cleric (Trickery) · Support | Decoys are his output | The trickster whose mirror doubles take the hit | WIS. Ideal: Double HP and duration. Boosts barely move him |
| Rosalind | Bard (Lore) · Support | Ability 64% of her damage; setup is her output | The bard who sets up the team's big plays | Charge rate, then CHA. Reacts to almost nothing measured |
| Ylowyn | Sorcerer (Empathic) · Support | Ward, Evasion and heal are her output | The empath who makes the enemy miss | **Charge rate**, then CHA, then ability dice |
| Nix | Rogue (Arcane Trickster) · Support | Charge theft and Ward are her output | The thief who steals the enemy's spells | **Charge rate**, then INT, then attack speed (more Sneak Attacks) |
| Hewitt | Sorcerer (Clockwork) · Support | Buffing one ally is his output | The engineer who overclocks the carry | **Charge rate** (+31% help), then starting charge, then CHA |

## Patterns across the cast

Two stats carry most of the cast. Attack speed is the top stack for 15 heroes and charge rate for 13, while the six ability scores lead for only a handful.

| What they'd stack first | Heroes | Items that give it today |
| --- | --- | --- |
| Attack speed | Pillar, Father Gorr, Malthrax, Colony, Rico, Lorcan, Naill, Lumen, Tova, Leagues, Maxim, Suna, Sir Dane, Vela, Kaska (second) | Gloves of Swiftness, Vicious Weapon, Bracers of Haste, Quicksilver Vial, Vorpal Blade |
| Charge rate | Orlo, Bellin, Gains, Chuk, Toot, Ylowyn, Nix, Hewitt, Velith, Burbrax, Thia, Rosalind, Falcorn | Pearl of Power, Ring of Spell Storing, Staff of Power, Robe of the Archmagi, Stone of Intellect, Stone of Presence |
| On-hit dice | Wallaby, Nettle, Corvin | Frost Brand, Vicious Weapon, Flame Tongue, Sun Blade, Holy Avenger |
| Evasion | Arthur, Burbrax | Elven Cloak, Cloak of Evasion, Cloak of Displacement, Cloak of Arachnida, Cloak of Invisibility |
| CON / HP | Kaska, Juniper, Zark, Durn (via AC), Gilthrax | Stone of Fortitude, Amulet of Health, Belt of Hill Giant Strength, Periapt |
| Their key ability score | Cinder (CHA), Tobbin (CHA), Jamison (CHA), Faelan (INT), Bram (WIS), Saint (WIS), Petra (STR) | The six +2 stones and the two Belts |
| Something only they use | Gilthrax (item count), Sister Victory (kills in aura), Gains (gold held), Moxie and Zoe (starting charge), Mother Laurel (ability dice) | Varies |

- **Six kits have no measured scaling hook.** Petra, Falcorn, Morel, Zark, Saint and Rosalind barely react to any boost, so they have nothing to stack toward an Act 3 power spike. They need a stat or a run-long counter their kit cashes in.
- **WIS and INT are thin stacks.** WIS leads for only two heroes, even though Lorcan's Marks, Thia's Burn and Morel's Poison would ideally scale with it. INT matters to four. No item amplifies Burn, Poison, summons, Hex or Hunter's Mark, so those kits can't build toward their own fantasy.
- **Attack speed and charge rate are universal currencies.** Items that give either fit almost anyone, which is why the defensive and charge items measured best in the item tests. Stat stones are the opposite: each fits only the few heroes that read that score.
- **Crowded and empty niches.** There are five divers, three Hex blasters and two dodge duelists, against one summoner caster (Bellin), one gold engine (Gains) and one item engine (Gilthrax). New heroes, and the fixes in the overlap table, should aim at the empty niches.

## Back-end taxonomy

Each hero gets three labels on the back end: a subtype (how they deliver and what to buy them), a damage type (what defense it hits through), and optional tags. The card still shows only the job. A subtype is defined by the item stats it turns into power, so every subtype answers "what goes on this hero?"

| Subtype | Job rules it uses | Core loop | Buys |
| --- | --- | --- | --- |
| Slayer | Attacker | Melee, basic attacks are the kit | Attack speed, on-hit dice |
| Marksman | Attacker | Ranged, basic attacks are the kit | Attack speed, on-hit dice |
| Reaper | Caster | Melee, the ability is the kit | Charge rate, ability dice |
| Blaster | Caster | Ranged, the ability is the kit | Charge rate, ability dice |
| Bulwark | Frontline | Survives on Ward | Charge rate and the stat their Ward reads |
| Fortress | Frontline | Survives on AC and SR | AC, SR |
| Heavy | Frontline | Survives on HP, regen and self-healing | HP, CON, regen |
| Healer | Support | Heals allies | Charge rate, key stat |
| Warder | Support | Shields allies | Charge rate, key stat |
| Enchanter | Support | Buffs allies or debuffs foes | Charge rate, starting charge |

- **Damage type:** Martial (physical, resisted by AC), Magic (resisted by SR), Faith (Radiant) or Hybrid. A hero gets one type when 75% or more of their measured damage is that type; otherwise they're Hybrid, named by their two parts.
- **Feeds** (supports only): the kind of ally the support amplifies. It's a separate field so it never gets confused with the damage type the support deals.
- **Tags** describe delivery, not what to buy: Summoner, Over time, Dodge, Dive, Area. A tagged hero still buys for their subtype. Tova's falcon dives on attacks, so she's a Marksman. Bellin's Homunculus grows from his casts and kills, so he's a Blaster.

## Cast breakdown

The 48 heroes split into 18 attack-core damage dealers (9 Slayers, 9 Marksmen), 11 ability-core (4 Reapers, 7 Blasters), 10 frontliners and 9 supports. Martial is 23 heroes, Magic 14, Hybrid 10 and Faith only 1 (Lumen). Heroes marked \* are on your rework shortlist.

| Subtype | Martial | Magic | Faith | Hybrid | Total |
| --- | --- | --- | --- | --- | --- |
| Slayer | 6 | — | — | 3 | 9 |
| Reaper | 4 | — | — | — | 4 |
| Marksman | 5 | 3 | 1 | — | 9 |
| Blaster | 1 | 5 | — | 1 | 7 |
| Bulwark | 2 | — | — | 1 | 3 |
| Fortress | 1 | — | — | — | 1 |
| Heavy | 2 | — | — | 4 | 6 |
| Healer | 1 | — | — | — | 1 |
| Warder | — | 2 | — | — | 2 |
| Enchanter | 1 | 4 | — | 1 | 6 |
| **Total** | 23 | 14 | 1 | 10 | 48 |

- **Thin spots:** one Fortress (Durn), one pure Healer (Jamison), one Faith hero, and no Magic Slayer, Reaper or frontliner.
- **11 card jobs would change** under the new rules. Every Brawler becomes a Slayer or a Reaper; Moxie becomes a Blaster and Falcorn a Reaper, so both move to caster rules.
- **Four heroes show no clear stat to stack** (Petra, Falcorn, Morel, Saint). Their kits need a scaling hook before items can feed them.

| Hero | Subtype | Damage type (measured) | Range | Tags | What to buy them | Feeds | Card job change |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Arthur | Slayer | Martial (91%) | Melee | Dodge | Attack speed, then STR | — | Brawler → Attacker |
| Burbrax | Slayer | Hybrid (Martial 56 / Magic 36) | Melee | Dodge, Over time | Charge rate, then attack speed | — | Brawler → Attacker |
| Colony | Slayer | Hybrid (Martial 56 / Magic 40) | Melee | Area | Attack speed, then charge rate | — | Brawler → Attacker |
| Corvin | Slayer | Martial (95%) | Melee | — | On-hit dice, then ability dice | — | — |
| Father Gorr | Slayer | Hybrid (Martial 54 / Faith 42) | Melee | Area | Attack speed, then charge rate | — | Brawler → Attacker |
| Kaska \* | Slayer | Martial (93%) | Melee | Dive | HP/CON (form), then attack speed | — | Brawler → Attacker |
| Naill | Slayer | Martial (86%) | Melee | — | Attack speed, then on-hit dice | — | — |
| Rico \* | Slayer | Martial (97%) | Melee | Dodge | Attack speed, then on-hit dice | — | Brawler → Attacker |
| Velith | Slayer | Martial (86%) | Melee | Dive, Over time | Charge rate, then attack speed | — | — |
| Falcorn \* | Reaper | Martial (98%) | Melee | Dive | Charge rate (no clear hook) | — | Attacker → Caster |
| Malthrax | Reaper | Martial (82%) | Melee | — | Attack speed, then on-hit dice | — | Brawler → Caster |
| Petra | Reaper | Martial (79%) | Melee | Dive | STR, then charge rate (no clear hook) | — | Brawler → Caster |
| Pillar | Reaper | Martial (95%) | Melee | Area | Attack speed, then STR, then HP | — | Brawler → Caster |
| Leagues \* | Marksman | Magic (98%) | Ranged (4) | — | Attack speed, then CHA | — | — |
| Lorcan | Marksman | Martial (97%) | Ranged (4) | — | Attack speed | — | — |
| Lumen | Marksman | Faith (95%) | Ranged (3) | Area | Attack speed, then charge rate | — | — |
| Maxim | Marksman | Martial (93%) | Ranged (3) | — | Attack speed, then DEX | — | — |
| Nettle \* | Marksman | Magic (100%) | Ranged (3) | Over time | On-hit dice, then attack speed | — | — |
| Suna | Marksman | Martial (96%) | Ranged (4) | — | Attack speed, then DEX | — | — |
| Thia | Marksman | Magic (92%) | Ranged (3) | Area, Over time | Attack speed, then charge rate | — | — |
| Tova | Marksman | Martial (100%) | Ranged (2) | Summoner | Attack speed (falcon dives on attacks) | — | — |
| Wallaby | Marksman | Martial (99%) | Ranged (2) | — | On-hit dice, then attack speed | — | — |
| Bellin | Blaster | Hybrid (Magic 68 / Martial 31) | Ranged (3) | Summoner, Area | Charge rate, then ability dice | — | — |
| Chuk | Blaster | Magic (87%) | Ranged (3) | Area | Charge rate | — | — |
| Cinder | Blaster | Magic (100%) | Ranged (4) | Area | CHA, then on-hit dice, then charge rate | — | — |
| Gains | Blaster | Magic (100%) | Ranged (4) | — | Charge rate, then INT | — | — |
| Morel | Blaster | Magic (96%) | Ranged (2) | Summoner, Area, Over time | Charge rate (no clear hook) | — | — |
| Moxie | Blaster | Martial (95%) | Ranged (3) | Area | Starting charge, then charge rate | — | Attacker → Caster |
| Orlo | Blaster | Magic (96%) | Ranged (4) | Area | Charge rate, then INT | — | — |
| Corporal Tobbin | Bulwark | Martial (99%) | Melee | — | CHA, then CON | — | — |
| Gilthrax \* | Bulwark | Martial (90%) | Melee | — | Item count, then CON | — | — |
| Sir Dane \* | Bulwark | Hybrid (Martial 65 / Faith 35) | Melee | — | Attack speed, then CHA | — | — |
| Durn | Fortress | Martial (87%) | Melee | Over time | AC, then CON | — | — |
| Bram | Heavy | Martial (100%) | Melee | — | WIS, then HP | — | — |
| Juniper | Heavy | Hybrid (Martial 70 / Magic 28) | Melee | — | HP/CON (form), then attack speed | — | — |
| Mother Laurel | Heavy | Hybrid (Martial 74 / Faith 26) | Melee | — | Ability dice, then charge rate (later: less attack damage, more Radiant) | — | — |
| Sister Victory \* | Heavy | Hybrid (Martial 57 / Magic 43) | Melee | Area | Kills in aura, then CON | — | — |
| Vela | Heavy | Hybrid (Magic 59 / Martial 39) | Melee | — | Attack speed (Ki hook, decided), then HP/CON | — | — |
| Zark | Heavy | Martial (88%) | Melee | Area | HP/CON and regen | — | — |
| Brother Jamison | Healer | Martial (100%) | Melee | — | CHA, then charge rate | Bonded allies | — |
| Faelan | Warder | Magic (97%) | Ranged (3) | — | INT, then charge rate | Lowest-HP ally | — |
| Ylowyn | Warder | Magic (100%) | Ranged (3) | — | Charge rate, then CHA | Top caster (Magic) | — |
| Hewitt | Enchanter | Magic (100%) | Ranged (3) | — | Charge rate, then starting charge | One carry (any) | — |
| Nix | Enchanter | Magic (100%) | Ranged (3) | — | Charge rate, then INT | Casters (charge) | — |
| Rosalind | Enchanter | Magic (100%) | Ranged (3) | — | Charge rate, then CHA | Casters (Magic) | — |
| Saint | Enchanter | Magic (100%) | Ranged (4) | Dodge | WIS (no clear hook) | Frontline | — |
| Toot | Enchanter | Hybrid (Martial 55 / Magic 45) | Ranged (2) | Summoner | Charge rate, then CHA | Anyone | — |
| Zoe | Enchanter | Martial (95%) | Melee | — | Starting charge, then charge rate | Item holders | — |

## Items by subtype

The 37 items sort into eight stat buckets, and each bucket has a natural subtype home. Matching an item to its home roughly triples what it does for the hero's own output, but it barely changes how much party HP it saves.

- **Party HP saved** is the average across all heroes in the potential test (Gilthrax left out, since any item feeds his passive). **Most party HP on** is the subtype group where the item saved the most.
- **Holder's own output** is the change in the holder's damage plus healing and Ward per second on its home group. Survival items show about 0% there because they work by keeping the holder alive, not by raising output.
- **The holder matters for output, not for survival.** For most items, the best and worst subtype differ by only 2–7 points of party HP. Vorpal Blade adds 48% to an attacker's damage and about 15% to a frontliner's, yet saves similar party HP on both. Today, "this item fits my hero" is mostly felt in damage numbers, not in wins.
- **Attackers have the deepest shelf.** 14 items feed Slayers and Marksmen (attack speed, on-hit dice, STR), but only 6 charge items serve the 20 Blasters, Reapers and supports.
- **Bulwark, Healer and Warder have no items of their own.** Under the no-dead-items rule they shouldn't get any. They run on charge items, and once the ability-size multipliers land, the INT, WIS and CHA stones become their items.
- **Fortress is the weakest bucket.** AC and SR items save 5.8–8.8 points, against up to 19.3 for HP and regen and 13.9 for Evasion. Evasion cloaks are best on frontliners, so when Evasion moves out of items, that budget can go to AC and SR and give Fortress a real shelf.
- **Reapers top the most party HP column often** because they're melee and cast-driven, so both attack and charge items reach them. They're the natural hybrid shoppers.
- **Gaps at Uncommon:** no regen item, and the only cheap Pierce item (Bodkin Quiver) does almost nothing. **Faith** attackers' home is the two Radiant weapons (Sun Blade, Holy Avenger).

| Gives | Natural home | Item | Rarity, price | Party HP saved, avg | Most party HP on | Holder's own output, on home |
| --- | --- | --- | --- | --- | --- | --- |
| Attack speed | Slayer, Marksman | **Gloves of Swiftness**: Attack 20% faster. | Uncommon, 8g | 7.8 | Marksman (9.6) | +17% |
| Attack speed | Slayer, Marksman | **Bracers of Haste**: Attack 30% faster. | Rare, 15g | 9.8 | Reaper (12.5) | +26% |
| Attack speed | Slayer, Marksman | **Quicksilver Vial**: +30% attack speed (+5% per win, max +50%), +20% Pierce. | Epic, 24g | 12.8 | Slayer (16.3) | +43% |
| Attack speed | Slayer, Marksman | **Vorpal Blade**: +35% Attack Speed, +30% Pierce. On hit: +1d8 physical. | Legendary, 34g | 15.3 | Slayer (18.6) | +48% |
| Weapon and on-hit dice | Slayer, Marksman | **+1 Weapon**: Weapon die one size bigger, +2 attack damage. | Rare, 15g | 8.2 | Slayer (9.6) | +15% |
| Weapon and on-hit dice | Slayer, Marksman | **Sharpening Stone**: +2 attack damage, +2 per win held (max +8 total). | Rare, 15g | 11.2 | Slayer (13.6) | +26% |
| Weapon and on-hit dice | Slayer, Marksman | **Vicious Weapon**: On hit: +1d6 physical, attack 10% faster. | Rare, 15g | 10.4 | Slayer (12.5) | +24% |
| Weapon and on-hit dice | Slayer, Marksman | **Frost Brand**: On hit: +1d4 cold and Slow 15% for 1s. | Rare, 15g | 10.0 | Blaster (11.5) | +16% |
| Weapon and on-hit dice | Slayer, Marksman | **Flame Tongue**: On hit: +1d6 fire and 3 Burn (3s). | Epic, 24g | 12.2 | Marksman (13.7) | +25% |
| Weapon and on-hit dice | Slayer, Marksman | **Sun Blade**: Weapon die one size bigger. On hit: +1d8 Radiant. | Epic, 24g | 12.9 | Marksman (15.3) | +34% |
| Weapon and on-hit dice | Slayer, Marksman | **Holy Avenger**: Weapon die one size bigger, +3 SR. On hit: +2d6 Radiant. | Legendary, 34g | 15.7 | Slayer (18.5) | +47% |
| STR | Slayer, Reaper | **Stone of Might**: +2 STR, +1 attack damage | Uncommon, 8g | 4.9 | Reaper (6.8) | +5% |
| STR | Slayer, Reaper | **Belt of Hill Giant Strength**: +3 STR, +2 CON | Rare, 15g | 8.1 | Reaper (9.1) | +9% |
| STR | Slayer, Reaper | **Belt of Storm Giant Strength**: +5 STR, +3 CON, +4 attack damage. | Legendary, 34g | 13.1 | Slayer (14.7) | +24% |
| Charge and ability dice | Blaster, Reaper, supports | **Pearl of Power**: Start fights with +35 charge, +10% cast rate. | Uncommon, 8g | 8.2 | Support (9.9) | +9% |
| Charge and ability dice | Blaster, Reaper, supports | **Ring of Spell Storing**: Start fights with +45 charge, +15% cast rate. | Rare, 15g | 11.3 | Support (12.6) | +14% |
| Charge and ability dice | Blaster, Reaper, supports | **Staff of Power**: +50 starting charge, +30% cast rate, +2 SR, +1d8 to casted abilities. | Epic, 24g | 15.2 | Reaper (16.2) | +30% |
| Charge and ability dice | Blaster, Reaper, supports | **Robe of the Archmagi**: +3 AC, +4 SR, +30% cast rate, +1d10 to casted abilities. | Legendary, 34g | 15.0 | Frontline (17.5) | +24% |
| Charge and ability dice | Blaster, Reaper, supports | **Stone of Intellect**: +2 INT, +10% cast rate | Uncommon, 8g | 6.3 | Support (8.3) | +11% |
| Charge and ability dice | Blaster, Reaper, supports | **Stone of Presence**: +2 CHA, +10% cast rate | Uncommon, 8g | 6.7 | Support (8.3) | +7% |
| HP and regen | Heavy | **Stone of Fortitude**: +3 CON | Uncommon, 8g | 6.3 | Marksman (7.0) | +2% |
| HP and regen | Heavy | **Amulet of Health**: +3 CON, +12 HP | Rare, 15g | 9.4 | Slayer (10.3) | +0% |
| HP and regen | Heavy | **Periapt of Wound Closure**: Regenerate 1 HP/s, +14 HP. Last Stand lasts 0.5s longer. | Rare, 15g | 9.8 | Blaster (10.6) | +2% |
| HP and regen | Heavy | **Greater Potion of Healing**: Once per fight, at half HP: heal 6d4+6. | Rare, 15g | 8.7 | Slayer (9.8) | +3% |
| HP and regen | Heavy | **Scarab of Protection**: +3 AC, +4 SR, +35 HP, regenerate 1 HP/s. | Epic, 24g | 14.1 | Reaper (15.6) | +4% |
| HP and regen | Heavy | **Ring of Regeneration**: +45 HP, +2 AC, +2 SR, 3 HP/s regen. Once at half HP: heal 8d6+10. | Legendary, 34g | 19.3 | Reaper (22.3) | +13% |
| AC and SR | Fortress | **Iron Shield**: +3 AC, +8 HP | Uncommon, 8g | 6.8 | Marksman (7.8) | -1% |
| AC and SR | Fortress | **Warding Charm**: +3 SR | Uncommon, 8g | 5.8 | Marksman (6.7) | -1% |
| AC and SR | Fortress | **Cloak of Protection**: +2 AC, +2 SR, +2 CON | Rare, 15g | 8.8 | Reaper (9.7) | +1% |
| Evasion | Dodge kits (moving out of items) | **Elven Cloak**: +10% Evasion, +1 DEX | Uncommon, 8g | 7.5 | Frontline (8.3) | -1% |
| Evasion | Dodge kits (moving out of items) | **Cloak of Evasion**: +20% Evasion, +1 AC | Rare, 15g | 10.8 | Frontline (14.3) | -1% |
| Evasion | Dodge kits (moving out of items) | **Cloak of Displacement**: First 2 attacks against you miss. +20% Evasion, +2 AC. | Epic, 24g | 13.3 | Frontline (16.6) | -1% |
| Evasion | Dodge kits (moving out of items) | **Cloak of Arachnida**: Basic attacks inflict 2 Poison. +2 SR, +15% Evasion. | Epic, 24g | 12.8 | Frontline (15.0) | +3% |
| Evasion | Dodge kits (moving out of items) | **Cloak of Invisibility**: +25% Evasion, +2 AC. Start in Stealth (3s); first 2 attacks miss. | Legendary, 34g | 13.9 | Reaper (15.9) | -14% |
| Off-key stats | Few heroes | **Stone of Agility**: +2 DEX | Uncommon, 8g | 4.2 | Marksman (5.5) | +4% |
| Off-key stats | Few heroes | **Stone of Insight**: +2 WIS | Uncommon, 8g | 4.7 | Marksman (5.7) | +3% |
| Off-key stats | Few heroes | **Bodkin Quiver**: +20% Pierce, +2 DEX | Uncommon, 8g | 5.8 | Marksman (7.3) | +7% |

## Decisions so far

None of these are built yet. They set direction for the cast, item and scaling passes.

- **Rework later:** Sir Dane, Sister Victory, Leagues, Nettle, Gilthrax, Rico, Falcorn and Kaska, after the cast is sorted and items and scaling are readjusted.
- **Labels:** Velith stays a Slayer, because items name no specifics and she can build either way. Zoe is an Enchanter. Supports that apply statuses to foes are Enchanters. Mother Laurel stays Hybrid; she may need less attack damage and more Radiant to fit her theme.
- **Vela:** Ki becomes her scaling hook (attacks build Ki, Ki feeds her drain-heal). She stays a Heavy, because her durability is HP and healing, not resistances.
- **Ability scores:** abilities and passives may add multiples of an ability modifier (written "+2×WIS"). The multiplier follows ability size: Small ×1, Medium ×2, Big ×3, Nuke ×4, so a stat point is worth a similar share of every cast. Attacks stay at ×1 to ×2.
- **Tier 2 role changes:** a path may change a hero's subtype (Living Flame makes Cinder a Magic Marksman). The card does not show it: the change is a reveal at rank-up that rewards game knowledge and invites a pivot in the moment.
- **Ward and healing:** Ward is overrepresented (20 of 48 base kits) and self-healing underrepresented (6 kits); rebalance later, with Ward kept as the Bulwark identity.
- **Evasion:** an innate or buff status, not an item staple. **Items:** never call out a mechanic only some kits have.

* **Attack timer (decided Nov 30):** casting pauses the attack timer for the cast time; it no longer restarts the swing. The restart was a hidden multiplier: frontliners cast every 3–4 seconds, lost 19–36% of their fighting time to restarts, and so got 37–47% more attacks from +25% attack speed. With the pause, +25% attack speed gives 23–28% more attacks on every hero. Tested in the harness only (not yet in the build): frontliners attack 21–53% more often at base, and balanced-bot runs clear Act 3 23% of the time vs 21%, engine-bot runs 18% vs 13%. Frontliners' and supports' attack dice should come down when this ships, in line with widening the job gap.
