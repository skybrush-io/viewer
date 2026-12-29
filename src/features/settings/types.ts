export type DroneModelType = 'sphere' | 'quad' | 'flapper';

export function isValidDroneModelType(value: string): value is DroneModelType {
  return value === 'sphere' || value === 'quad' || value === 'flapper';
}

/**
 * Color schemes that the 3D view can use to color the drones.
 */
export const COLOR_SCHEMES = ['lights', 'white', 'safety'] as const;

export type ColorScheme = (typeof COLOR_SCHEMES)[number];

export function isValidColorScheme(value: string): value is ColorScheme {
  return (COLOR_SCHEMES as readonly string[]).includes(value);
}
