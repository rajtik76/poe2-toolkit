# The skills window: where the data lives

The art is in the UI sprite index, `art/uiimages1.txt` (see
[ggpk's DATA.md](../poe2-ggpk/DATA.md)), under `Art/2DArt/UIImages/`. Nothing in the
game's files places it: no `.ui` file describes the window (the one there is,
`Metadata/UI/InGameState/CharacterPanel/SkillPanel_console.ui`, is a single
label). So the places are measured. Checked on patch 1.0.0.5.3.

## Which sprite is what

Under `InGame/SkillPanel/` unless it says otherwise:

| Sprite | What it is |
|---|---|
| `Common/PanelTitleBar`, `SkillPanelFrame` | the title bar and the window's frame |
| `InGame/ConsoleNew/GemCrafting/BaseBg` | the dark background under the rows. Not `SkillGemPanelBG`, a blue stone the game does not show here |
| `SkillPanelExpandGem` | an expanded row, whatever gives the skill. `ExpandItem`, `ExpandGranted` and `ExpandAscendancy` are there, in other colours, and the game does not use them for an item's or an ascendancy's skill |
| `SkillPanelExpandDefault` | a collapsed row, and the head of a row with commands. Not `SkillPanelCollapseGem`, whose five holes the game does not show |
| `SkillPanelCommand1` to `4` | the band of a minion's command, between the head and the sockets |
| `SkillPanelExpandSockets` | the sockets' band of a row with commands |
| `SkillPanelSocketActiveExpandWhite`, `CollapseWhite` | the ring of the skill's own socket |
| `SkillPanelItemIcon`, `SkillPanelAscendancyIcon` | what that socket shows for a skill that is no gem of the character's: crossed weapons for an item's skill and a weapon's default attack, a clover for an ascendancy's |
| `SkillPanelSocketSupportWhite`, `WhiteTop` | a support socket, and its ring alone, drawn over a support. The coloured ones (`Red`, `Green`, `Blue`) the game does not show here |
| `SkillPanelSocketActiveExpandGold`, `CollapseGold`, `SkillPanelSocketSupportActiveWhite`, `ActiveWhiteTop` | the same rings on a meta gem's row, whose sockets take skills too, an empty one as well. Of the same sizes and in the same places, measured on a screenshot of Spell Totem; the collapsed one is not seen in the game yet |
| `AuraCircle`, `AuraFrame` | round the icon of a persistent skill that is on; the frame only for a buff (skill type `Buff`): Life Remnants has it, Skeletal Warrior does not |
| `SkillPanelAmountBg`, `Common/FourIconArrowSmall`, `InventoryPanelWeaponSwap1Normal` | the stat box, its arrow, the weapon set in it |
| `MinionMinus`, `MinionPlus`, `MinionCommandIcon` | the minions' buttons, white art the game tints, and a command's crown |
| `Common/IconExclamationRed` | the red mark on the icon |
| `SkillEffectRecommends/SkinRec`, `SkinRecIcon` | the skill effect button |

A socket shows the **gem's item art** (`ItemVisualIdentity.DDSFile`, gem-extractor's
`itemArt`), not its skill icon, the skill's own and the supports' alike, but for a lineage
support's: that shows its own plate and item (gem-extractor's `socketArt`; from the
data, not seen in the game). A support's is drawn larger than its socket and cut by the socket's circle.

## How the places were measured

On screenshots of the game's window at 1440 px (0.9 of the reference). Each sprite,
scaled by 0.9, was moved over the shot to where the colours differ least, most
pieces landing to a pixel: the row art differs by 1 of 255 on average, the sockets'
by 2. A window drawn from the data was then put beside the shot. `MEASURED` in
`src/buildSkillPanel.ts` has every place.

Not seen in the game yet, so inferred: a second to fourth command's band, and a
lineage support in a socket. The box of a command's stat matches no sprite: it is a
black box with a thin gold border.
