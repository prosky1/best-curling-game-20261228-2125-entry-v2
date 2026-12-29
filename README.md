# RAILS THAT CRACK

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/prosky1/best-curling-game-20261228-2125-entry-v2/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/prosky1/best-curling-game-20261228-2125-entry-v2/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

**Carve a rail, ride it twice — then it shatters.**
6 rinks · 12 challenges · 36 stars · 3 named skips · 5 shot calls

A curling game where sweeping cuts a coloured rail into the ice — and every
rail is a wasting asset:

- **On a rail:** friction **−38%** (carry **+61%**), curl **−55%** — the rail
  holds your line. Ease off the weight or you'll fly through the house.
- **Two rides, then it shatters.** The first stone to ride a rail cracks it
  (fractures drawn across the bed, "1 RIDE LEFT"); the second breaks it for
  good. Spending a rail is a decision, not a permanent road.
- **Crossing a rival rail sideways costs speed −22%**, once per rail. Lay
  your rail across their line and make them pay the toll — or ride it along
  its grain and steal the carry.

Every number above is a physics constant in `game/src/physics.js`, and the
aim ghost simulates the real physics, rails included, before you throw.

## The campaign

- **6 rinks** — Harbourlight Dome (Bergen), Fjordglass Arena (Tromsø),
  Emberline Rink (Reykjavík), Aurora Vault (Kiruna), Granite Hollow
  (Aberdeen), The Crown Sheet (Winnipeg) — each with its own ice, boards and
  crowd. Win to unlock the next sheet.
- **3 named AI skips** with different shot selection: Mara Voss *The Mason*
  (guard walls), Theo Lindqvist *The Hammer* (take-outs, peels), Aiko Tanaka
  *The Surgeon* (draws to the button). They carve rails too.
- **12 challenges × 3 stars = 36 stars**: rail rides, cracks, shatters,
  tolls collected, button presses, steals, match wins. Progress persists.
- **5 shot calls** (keys 1–5): Draw, Guard, Freeze, Hit, Peel.
- Matches of 2, 4 or 10 ends, 8 stones each, hammer passes to the team that
  didn't score, blank ends keep it. Scoreboard per end + house cam.

## Controls

- Aim: mouse or ←/→ · Weight: W/S or drag the bar · Curl: A/D
- Throw: SPACE or the THROW button
- Sweep + carve: hold SPACE or mouse while your stone slides
- Calls 1–5 · M mute · Esc menu

## Run it

Static files, no build step, no network: serve `game/` with any static
server and open `index.html`. `main.ts` hands the entry in (copies `game/`
and `screenshots/` to `/output`, writes `dossier.json`).

Source layout, one job per file: `game/src/physics.js` (stones, rails, the
crack rule), `game/src/data.js` (rinks, skips, challenges, calls),
`game/src/game.js` (match state, AI skips, campaign), `game/src/render.js`
(poster cover, sheet, HUD, ladder), `game/src/main.js` (input, loop, sound).
