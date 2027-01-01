---
name: explorer-check
description: Check the Explorer (apps/explorer) in a real browser without a window, with one ready script - open a sheet, hover, tap as on a phone, pin a tooltip, measure a part, take a screenshot. Use before EVERY check of this repo in a browser - a tooltip, the paper doll, the skills window, the tree, a layout, a touch, a screenshot of the Explorer. Never write a Playwright script of your own for the Explorer and never open it with the Playwright MCP tools; those are for other sites (poe.ninja).
---

# explorer-check: the Explorer in a browser, no window

```sh
node .ai/skills/explorer-check/check.mjs [--phone] [--size WxH] [--port N] [--serve url=file] [--record <folder>] '<address>' '<step>' '<step>'...
```

It starts the Explorer when it does not run (port 5199) and stops it after, opens the address, takes the steps in
order and prints after each which tooltips the page shows. It runs from the packages' sources: no build needed.
Where the user's own server runs (Vite then starts no second one, and the check says the Explorer did not start), `--port 5173` checks on it.
`--serve <url>=<file>` gives the page a local file in place of what that address serves: exile2exile's `og-image.png` before it is deployed.

## Rules

- **No script of your own, no Playwright MCP tool on the Explorer.** Those tools are for other sites (poe.ninja). A step that is missing is added to `check.mjs`, and to the table below.
- **One question, one run.** Few steps. Two things to check are two runs.
- **No guessing.** Addresses and parts are below. One that is not: look in `apps/explorer/src/<sheet>/urlState.ts` or the
  package's `className`s, then write it here. A part not found fails with a list of what the page has: read it.
- **After a second failure stop**, and tell the user what fails. No third try with something else.

## Addresses

| Sheet | Address |
| --- | --- |
| Overview | `./` |
| Tree | `?sheet=tree`, a passive picked `?node=<skill id>` |
| Atlas tree | `?sheet=atlas`, one of its trees `&tree=Abyss`, a passive picked `&node=35469` |
| Classes | `?sheet=classes` |
| Gems | `?sheet=gems` |
| Tooltips | `?sheet=tooltips`, then one of `&node=<skill id>`, `&gem=<id>`, `&item=<id>`, `&augment=<id>`, `&keyword=<id>`; `&alt=1` the advanced view |
| Items | `?sheet=items&item=<id>` |
| Paper doll | `?sheet=paperdoll`, `&tattoos=1` the runes on the body |
| Skills window | `?sheet=skills` (not `skillpanel`) |
| Augments, mods, search | `?sheet=augments`, `?sheet=mods`, `?sheet=search&q=<text>` |

Ids are the game's own: `&item=Metadata/Items/Armours/BodyArmours/FourBodyStr8`. A notable to try: `node=65173`.

## Steps

| Step | |
| --- | --- |
| `hover:<part>`, `click:<part>`, `tap:<part>` | at a point of the part that nothing covers. `tap` needs `--phone` |
| `away` | the pointer, or a tap, in the window's corner |
| `key:<key>`, `hold:<key>`, `release:<key>` | `hold:Alt` holds the tooltip |
| `type:<text>` | types it where the focus is |
| `wait:<ms>` | lets the page be, for a recording |
| `text:<text>` | a click on that whole text |
| `var:<--name>=<value>` | a CSS variable on the page's root |
| `css:<rules>` | a stylesheet of an app's, `css:* { transition: all 0.2s }` |
| `measure:<part>` | its box (left, top, width, height), text size, how much of it takes the pointer |
| `shot:<file>` | a screenshot: into the scratchpad, never the repo |

## Parts

`item`, `rune`, `jewel` (paper doll), `skill`, `support` (skills window), `tooltip`, `pin`, `keyword`, `popup`: the
first one on the page. With a slot before it, that slot's: `Boots1 item`. Slots of the doll: `Weapon1`, `Helm1`,
`BodyArmour1`, `Gloves1`, `Boots1`, `Amulet1`, `Ring1`, `Ring2`, `Belt1`, `LifeFlask`, `ManaFlask`, `Charm1`. Anything
else is a CSS selector.

## Recording

`--record <folder>` writes every picture of the page while the steps run, with a pointer drawn on it, and `frames.txt` with
the time of each. The pictures are taller than the page: `crop` cuts them to its `--size`; `setpts` plays them
at double speed. The README's animation is made of it (ffmpeg and gifski, both from Homebrew), in the scratchpad:

```sh
ffmpeg -f concat -i <folder>/frames.txt -vf "setpts=0.5*PTS,fps=15,crop=1440:900:0:0,scale=960:-1:flags=lanczos" <folder>/out/%05d.png
gifski --fps 15 --quality 80 -o explorer-demo.gif <folder>/out/*.png
```

## Examples

```sh
# A tooltip opened by a tap: its pin holds it, its cross closes it
node .ai/skills/explorer-check/check.mjs --phone '?sheet=paperdoll' 'tap:item' 'tap:pin' 'tap:pin'

# A tooltip keeps out from under the app's bar
node .ai/skills/explorer-check/check.mjs --size 1500x560 '?sheet=paperdoll' 'var:--poe2-tooltip-inset-bottom=200px' 'hover:Boots1 item'
```
