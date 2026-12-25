import type { TableRow } from '@poe2-toolkit/ggpk';

/** The least `buildJewelRadii` needs, for a `buildTree` test about something else. */
export const JEWEL_RADII_TABLES: Record<string, TableRow[]> = {
  PassiveJewelRadii: [{ ID: 'Small', Radius: 1000, RingInnerRadius: 800, RingOuterRadius: 1100 }],
  PassiveJewelRadiiArt: [{ Id: 'Default', Circle1: 'Art/C', Circle2: 'Art/C', Inverse1: 'Art/I', Inverse2: 'Art/I' }],
  GameConstants: [{ Id: 'PassiveTreeJewelDistanceMultiplier', Value: 84, Divisor: 100 }],
  ClientStrings: [{ Id: 'JewelRadiusSmall', Text: 'Small' }],
};
