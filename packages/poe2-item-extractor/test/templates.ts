/** Item templates for the unit tests, written as the game writes them, and a `file` that serves them by path. */

/** UTF-16LE behind a byte order mark, as the game's `.it` files are. */
export function utf16(text: string): Uint8Array {
  const bytes = new Uint8Array(2 + text.length * 2);
  const view = new DataView(bytes.buffer);

  bytes.set([0xff, 0xfe]);

  for (let i = 0; i < text.length; i += 1) {
    view.setUint16(2 + i * 2, text.charCodeAt(i), true);
  }

  return bytes;
}

const it = (body: string): string => `version 3\r\n${body}`;

/** A small chain of each kind: equipment, weapons, armour, a shield with an empty `Sockets {}`, flasks, a jewel, a ring. */
export const TEMPLATES: Record<string, string> = {
  'Metadata/Items/Item': it(`abstract\nextends "nothing"\n\nBase\n{\n\tbase_level = 1\n\ttag = "default"\n}\n\nclient\n{\n\tRenderItem\n\t{\n\t}\n}\n`),
  'Metadata/Items/Equipment': it(`abstract
extends "Metadata/Items/Item"

Mods
{
	stat_description_list = "Data/StatDescriptions/stat_descriptions.csd"
	enable_rarity = "normal"
	enable_rarity = "magic"
	enable_rarity = "rare"
	enable_rarity = "unique"
}
`),
  'Metadata/Items/Weapons/AbstractWeapon': it(`abstract
extends "Metadata/Items/Equipment"

Mods
{
	inventory_type = "Weapon"
}
Quality
{
	max_quality = 20
}
Base
{
	tag = "weapon"
}
Sockets
{
	socket_info = "1:5:100"
}
`),
  'Metadata/Items/Weapons/TwoHandWeapons/AbstractTwoHandWeapon': it(`abstract
extends "Metadata/Items/Weapons/AbstractWeapon"

Base
{
	tag = "twohand"
}

Sockets
{
	socket_info = "1:5:100 2:5:100"
}
`),
  'Metadata/Items/Weapons/TwoHandWeapons/TwoHandSwords/AbstractTwoHandSword': it(`abstract
extends "Metadata/Items/Weapons/TwoHandWeapons/AbstractTwoHandWeapon"

Base
{
	tag = "sword"
	tag = "two_hand_weapon"
}
client
{
	Base
	{
		tag = "drawn_only"
	}
}
`),
  'Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/AbstractOneHandSword': it(`abstract
extends "Metadata/Items/Weapons/AbstractWeapon"

Base
{
	tag = "onehand"
	tag = "sword"
	tag = "one_hand_weapon"
}
`),
  'Metadata/Items/Weapons/TwoHandWeapons/FishingRods/AbstractFishingRod': it(`abstract
extends "Metadata/Items/Weapons/TwoHandWeapons/AbstractTwoHandWeapon"

Base
{
	tag = "fishing_rod"
	remove_tag = "weapon"
}

Sockets
{
}
`),
  'Metadata/Items/Armours/AbstractArmour': it(`abstract
extends "Metadata/Items/Equipment"

Base
{
	tag = "armour"
}
Quality
{
	max_quality = 20
}
Sockets
{
	socket_info = "1:5:100"
}
`),
  'Metadata/Items/Armours/Shields/AbstractShield': it(`abstract
extends "Metadata/Items/Armours/AbstractArmour"

Base
{
	x_size = 2
	y_size = 2
	tag = "shield"
}
Mods
{
	inventory_type = "Offhand"
}
Sockets
{
}
`),
  'Metadata/Items/Flasks/AbstractFlask': it(`abstract
extends "Metadata/Items/Item"
Base
{
	tag = "flask"
}
Quality
{
	max_quality = 20
}
Mods
{
	enable_rarity = "normal"
	enable_rarity = "magic"
	disable_rarity = "rare"
	enable_rarity = "unique"
	enable_rarity = "legendary"
	inventory_type = "Flask"
}
`),
  'Metadata/Items/Flasks/AbstractLifeFlask': it(`abstract
extends "Metadata/Items/Flasks/AbstractFlask"
Base
{
	tag = "life_flask"
}
`),
  'Metadata/Items/Jewels/AbstractJewel': it(`abstract
extends "Metadata/Items/Item"

Mods
{
	enable_rarity = "magic"
	enable_rarity = "rare"
	enable_rarity = "unique"
	disable_rarity = "relic"
	inventory_type = "passivejewels"
}
`),
  'Metadata/Items/Rings/AbstractRing': it(`abstract
extends "Metadata/Items/Equipment"

Base
{
	tag = "ring"
}
Mods
{
	inventory_type = "Ring"
}
Sockets
{
	socket_info = "0:1:1 1:9999:100 2:9999:90"
}
`),
};

/** A source's `file`: the templates above by their path (`<id>.it`, any case), UTF-16LE but one, which is UTF-8. */
export function templateFile(path: string): Promise<Uint8Array | null> {
  const id = Object.keys(TEMPLATES).find((key) => `${key}.it`.toLowerCase() === path.toLowerCase());

  if (id === undefined) {
    return Promise.resolve(null);
  }

  return Promise.resolve(id === 'Metadata/Items/Rings/AbstractRing' ? new TextEncoder().encode(TEMPLATES[id]) : utf16(TEMPLATES[id]!));
}
