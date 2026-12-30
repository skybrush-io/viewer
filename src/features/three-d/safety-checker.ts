/**
 * @file Safety checker that finds the drones violating the safety limits of
 * the show and assigns highlight colors to them.
 */

import parseColor from 'color';

import { Colors } from '@skybrush/app-theme-mui';
import { ProximityDetector } from '@skybrush/math';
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
 * Index of a drone and the color that should replace its normal color.
 */
export type ColorOverride = readonly [
  droneIndex: number,
  color: Readonly<Color>,
];

/**
 * Returns whether the given value exceeds the given limit. Limits that are
 * not positive finite numbers are ignored.
 */
function isAboveLimit(value: number, limit: number): boolean {
  return limit > 0 && Number.isFinite(limit) && value > limit;
}

/**
 * Returns the minimum navigation altitude from the given validation settings,
 * or negative infinity if the settings do not specify one.
 */
function getMinNavAltitude(limits: ValidationSettings): number {
  const { minNavAltitude } = limits;
  return typeof minNavAltitude === 'number' && Number.isFinite(minNavAltitude)
    ? minNavAltitude
    : Number.NEGATIVE_INFINITY;
}

/**
 * Returns whether a drone at the given altitude and with the given horizontal
 * velocity violates the altitude limits. A drone violates them if it is above
 * the maximum altitude, or if it moves horizontally below the minimum
 * navigation altitude.
 */
function isAltitudeOutsideLimits(
  z: number,
  vx: number,
  vy: number,
  limits: ValidationSettings,
  minNavAltitude: number
): boolean {
  return (
    isAboveLimit(z, limits.maxAltitude) ||
    (z < minNavAltitude &&
      Math.hypot(vx, vy) > MAX_HORIZONTAL_VELOCITY_BELOW_NAV_ALTITUDE)
  );
}

/**
 * Returns whether the given velocity exceeds the horizontal or the vertical
 * velocity limits. The vertical limit depends on the direction of motion.
 */
function isVelocityAboveLimits(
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
 * Checks the positions and velocities of the drones against the safety limits
 * of the show, and assigns a highlight color to each drone that violates a
 * limit.
 *
 * Proximity violations are the most serious, followed by velocity and
 * altitude violations. A drone violating multiple limits gets the color of
 * the most serious violation. Drones below the minimum navigation altitude
 * are exempt from the proximity check.
 */
export class SafetyChecker {
  /**
   * Validation settings of the show that contain the safety limits.
   */
  settings: ValidationSettings;

  private readonly _overrides: ColorOverride[] = [];
  private readonly _proximityDetector = new ProximityDetector();
  private _tooClose = new Uint8Array(0);

  // State used by _isAboveMinNavAltitude() during getColorOverrides()
  private _minNavAltitude = Number.NEGATIVE_INFINITY;
  private _positions: Float64Array = new Float64Array(0);

  constructor(settings: ValidationSettings) {
    this.settings = settings;
  }

  /**
   * Checks the drones against the safety limits and returns the color
   * overrides of the drones that violate at least one limit.
   *
   * @param positions  the positions of the drones, three coordinates per drone
   * @param velocities the velocities of the drones, three components per drone
   * @param count      the number of drones
   * @returns the color overrides, ordered by drone index. The array is reused
   *          by the next call; do not keep a reference to it.
   */
  getColorOverrides(
    positions: Float64Array,
    velocities: Float64Array,
    count: number
  ): readonly ColorOverride[] {
    const { settings } = this;
    const overrides = this._overrides;
    const minNavAltitude = getMinNavAltitude(settings);

    if (this._tooClose.length < count) {
      this._tooClose = new Uint8Array(count);
    }

    const tooClose = this._tooClose;

    this._minNavAltitude = minNavAltitude;
    this._positions = positions;
    this._proximityDetector.findPointsTooClose(
      positions,
      count,
      settings.minDistance,
      this._isAboveMinNavAltitude,
      tooClose
    );

    overrides.length = 0;

    for (let index = 0; index < count; index++) {
      const offset = 3 * index;
      const z = positions[offset + 2];
      const vx = velocities[offset];
      const vy = velocities[offset + 1];
      const vz = velocities[offset + 2];

      if (tooClose[index]) {
        overrides.push([index, PROXIMITY_VIOLATION_COLOR]);
      } else if (isVelocityAboveLimits(vx, vy, vz, settings)) {
        overrides.push([index, VELOCITY_VIOLATION_COLOR]);
      } else if (isAltitudeOutsideLimits(z, vx, vy, settings, minNavAltitude)) {
        overrides.push([index, ALTITUDE_VIOLATION_COLOR]);
      }
    }

    return overrides;
  }

  private readonly _isAboveMinNavAltitude = (index: number): boolean =>
    this._positions[3 * index + 2] >= this._minNavAltitude;
}
