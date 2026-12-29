# Dungeon Battle Simulator

A browser-based tool for simulating turn-based combat between players and monsters. Compatible with the world’s
most popular role-playing game.

## Demo

https://dungeon-battle.ivlev.blog/

## Overview

Battle Simulator models engagements between two groups:

- Players & Henchmen (optional)
- Monsters

Each combatant can be defined by:

- Name
- Armor Class (ascending)
- Attack Bonus (to-hit)
- Hit Dice
- Damage: formulas like `d6`, `2d4`, `d6+1`, `d6+d4` (see [Damage syntax](#damage-syntax))
- Saving throws: Paralyze 14, Poison 12, Breath 15, Device 13, Magic 16 by default (0–20); a save succeeds when
  `d20 + bonus >= value`

Simulation strategies are:

- **Average**: uses average values for hit points and damage
- **Random**: rolls dice for each attack and hit-point roll
- **Max**: uses max values for hit points and damage (e.g., `6` for `d6` and `5` for `d4+1`)

## Damage syntax

- A damage formula is dice and numbers joined by `+` and `-`: `d6`, `2d4+1`, `d6+d10`, `d8-d4`, `5`. It has at most
  100 dice of a kind (`100d6`, `60d6+40d6`), dice up to `d1000` and numbers up to 1000. The damage field is up to 500
  characters.
- `,` separates attacks made in one turn: `d6, d6, d8` attacks three times.
- `|` separates alternative options, one option is used per turn: `d6, d6 | d8` attacks twice with `d6` or once with
  `d8`. The Max strategy picks the option with the highest max damage, Random and Average pick one at random.
- A name in angle brackets after the formula labels the attack in the log: `d6<Sword> | d4<Fire Breath>`. Names are
  optional, up to 30 characters, and can't contain `<`, `>`, `[`, `]`, `,` or `|`.
- An effect in square brackets after the formula and the name applies on hit: `d6<Bite>[save, modifier, ...]` or
  `d6[modifier, ...]`.
  - A save (`Paralyze`, `Poison`, `Breath`, `Device`, `Magic`, in any case) goes first and makes the target roll
    that save once per attack; a bonus or penalty goes in parentheses with a sign: `Poison(-2)`, `Paralyze(+2)`. A
    save needs modifiers. Without a save, modifiers always apply. The app writes saves capitalized.
  - Modifiers (on a failed save or without a save):
    - `paralyzed` / `paralyzed(d4)` — the target skips its turns until the end of battle / for d4 turns; attacks
      against it hit automatically for max weapon damage, and it fails all saves. Not to be confused with the
      `Paralyze` save: `d6[Paralyze, paralyzed]`
    - `petrified` / `petrified(d4)` — the target turns to stone until the end of battle / for d4 turns: it can't act
      or be attacked and takes no damage over time; a save is optional, and an effect has at most one `petrified`
      and no `paralyzed`.
      The other modifiers of the attack apply first, wherever `petrified` is written, and the target's other effects
      wait until it is no longer petrified. A side whose combatants are all dead or petrified loses to a side that can
      still fight; when neither can, the rounds go on until a statue comes back to life, and its side wins, or the
      battle is a draw if no statue will. Petrified ones are not survivors
    - `save_or_die` — the target dies; requires a save and goes with no other modifier but `targets`
    - `save_for_half(d8)` — d8 damage, half (rounded down) on a successful save; requires a save
    - `d8` — extra d8 damage; requires a save (without a save, add it to the formula: `d6+d8`)
    - `damage_each_round(d4)` / `damage_each_round(d4, 3)` — d4 damage at the start of each of the target's turns
      from the next round, until the end of battle / for 3 turns; identical effects don't stack
    - `targets` / `targets(4)` — an area attack on 3 / 4 enemies (fewer if there are fewer); requires a save. There
      is no roll to hit: every target rolls the save and the damage on its own. On a failed save it takes the damage
      of the attack and the modifiers, on a success nothing but half of `save_for_half`. Each target uses one of its
      attacks per round (Max Attacks per Target)
- The log names an effect by the attack name, else by the save, else by its modifiers. The summary counts every
  effect apart, by the attack name and the effect: `Bite (Poison, save_or_die)`.
- Examples: `d6<Sword>[Poison, save_or_die]`, `d6[Paralyze(+2), paralyzed(d4)]`,
  `d4<Fire Breath>[Breath, save_for_half(2d6)]`, `d4, d4 | d10<Fire>[damage_each_round(d4, 3)]`,
  `d4<Gaze>[Paralyze, petrified]`, `d6<Bomb>[Paralyze, save_for_half(d4), targets(4)]`. A thrown bomb whose damage
  comes only from the effect: `0<Bomb>[Paralyze, save_for_half(d4), targets(4)]`.

## Features

- Simulation can be configured with Stratege, Battles number, Biases for skipping turns for both sides, Maximum attacks allowed per figure.
- Detailed logs for each battle and round
- Summary of win percentages, a verdict on the balance (from Hopeless to Crushing victory, with how often the party still falls when favoured) and average survivors
- Export and Import from JSON to restore or share settings
- Share the results: the verdict and win percentages written on a scroll, as a PNG to download or send, and a link that opens the same battle and offers to run it again
- Limits that keep a shared link from hanging the page: up to 100 000 battles, 100 characters per side, names up to
  50 characters; a shared link asks before it runs the battle
