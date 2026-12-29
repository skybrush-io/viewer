/**
 * @file Constants and helper functions for the safety color scheme that
 * highlights the drones violating the safety limits of the show.
 */

import parseColor from 'color';

import { Colors } from '@skybrush/app-theme-mui';
import type { Color } from '@skybrush/show-format';

import type { ValidationSettings } from '~/features/validation/types';

/**
 * Converts a CSS color to the RGB array format used by the light program
 * players, with components between 0 and 1.
 */
const toColorArray = (color: string): Color => {
  const [red = 0, green = 0, blue = 0] = parseColor(color).unitArray();
  return [red, green, blue];
};

/**
 * Color of the drones that do not violate any safety limits.
 */
export const SAFE_COLOR: Readonly<Color> = [0.25, 0.25, 0.25];

/**
 * Horizontal velocity above which a drone below the minimum navigation
 * altitude counts as moving horizontally, in m/s.
 */
const MAX_HORIZONTAL_VELOCITY_BELOW_NAV_ALTITUDE = 0.1;

/**
 * Color of the drones that are above the altitude limit, or that move
 * horizontally below the minimum navigation altitude.
 */
export const ALTITUDE_VIOLATION_COLOR: Readonly<Color> = toColorArray(
  Colors.info
);

/**
 * Color of the drones that are faster than the velocity limits.
 */
export const VELOCITY_VIOLATION_COLOR: Readonly<Color> = toColorArray(
  Colors.warning
);

/**
 * Color of the drones that are too close to another drone.
 */
export const PROXIMITY_VIOLATION_COLOR: Readonly<Color> = toColorArray(
  Colors.error
);

/**
 * Returns whether the given value exceeds the given limit. Limits that are
 * not positive finite numbers are ignored.
 */
export function isAboveLimit(value: number, limit: number): boolean {
  return limit > 0 && Number.isFinite(limit) && value > limit;
}

/**
 * Returns whether a drone at the given altitude and with the given horizontal
 * velocity violates the altitude limits. A drone violates them if it is above
 * the maximum altitude, or if it moves horizontally below the minimum
 * navigation altitude.
 */
export function isAltitudeOutsideLimits(
  z: number,
  vx: number,
  vy: number,
  limits: ValidationSettings
): boolean {
  return (
    isAboveLimit(z, limits.maxAltitude) ||
    (z < getMinNavAltitude(limits) &&
      Math.hypot(vx, vy) > MAX_HORIZONTAL_VELOCITY_BELOW_NAV_ALTITUDE)
  );
}

/**
 * Returns whether the given velocity exceeds the horizontal or the vertical
 * velocity limits. The vertical limit depends on the direction of motion.
 */
export function isVelocityAboveLimits(
  vx: number,
  vy: number,
  vz: number,
  limits: ValidationSettings
): boolean {
  return (
    isAboveLimit(Math.hypot(vx, vy), limits.maxVelocityXY) ||
    isAboveLimit(vz, limits.maxVelocityZUp ?? limits.maxVelocityZ) ||
    isAboveLimit(-vz, limits.maxVelocityZ)
  );
}

/**
 * Returns the minimum navigation altitude from the given validation settings,
 * or negative infinity if the settings do not specify one.
 */
export function getMinNavAltitude(limits: ValidationSettings): number {
  const { minNavAltitude } = limits;
  return typeof minNavAltitude === 'number' && Number.isFinite(minNavAltitude)
    ? minNavAltitude
    : Number.NEGATIVE_INFINITY;
}
