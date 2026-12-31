import config from 'config';

import { createSelector } from '@reduxjs/toolkit';

import {
  skybrushToThreeJsPose,
  type Pose,
} from '@skybrush/aframe-components/spatial';
import {
  createLightProgramPlayer,
  createLightProgramPlayerWithRTHPlan,
  createPyroProgramWithRTHPlan,
  createTrajectoryPlayer,
  createTrajectoryWithRTHPlan,
  createYawControlPlayer,
  getCamerasFromShowSpecification,
  getCollectiveRTHPlanTimes,
  getDefaultCamera,
  getEnvironmentTypeFromSpecification,
  getLightProgramsFromSpecification,
  getPyroProgramsFromSpecification,
  getRTHPlansFromSpecification,
  getTrajectoriesFromSpecification,
  getTrajectoryDuration,
  getYawControlsFromSpecification,
  isProbablyPerspectiveCamera,
  type Camera,
  type Cue,
  type DroneSpecification,
  type ShowMetadata,
  type ShowSettings,
  type ShowSpecification,
  type Trajectory,
  type TrajectoryPlayer,
} from '@skybrush/show-format';

import {
  DEFAULT_CAMERA_NAME_PLACEHOLDER,
  MAX_PYRO_CUE_NAME_LENGTH,
  PYRO_GROUPING_WINDOW,
} from '~/constants';
import type { RootState } from '~/store';
import {
  formatDroneIndex,
  formatPlaybackTimestamp,
  truncate,
} from '~/utils/formatters';
import type { ShowDataSource } from './types';
import { DEFAULT_CAMERA_ORIENTATION, getCameraPose } from './utils';

export const canLoadShowFromLocalFile = (): boolean => config.io.localFiles;

const EMPTY_ARRAY: readonly unknown[] = Object.freeze([]);
const EMPTY_OBJECT = Object.freeze({});
const DEFAULT_CAMERAS: Record<string, Camera[]> = {
  // Skybrush coordinate system: X points forward, Y points left, Z points up.
  // [0, 0, 0] rotation is when the camera points downwards (negative Z) and the
  // up-vector of the camera points towards left (positive Y). To have an upright
  // camera that looks towards the positive X axis, we need to rotate around
  // the world X axis by 90 degrees and then around the world Z axis by -90
  // degrees.
  indoor: [
    {
      name: DEFAULT_CAMERA_NAME_PLACEHOLDER,
      position: [-10, 0, 2], // [0, 2, 10] when converted to Three.js
      orientation: DEFAULT_CAMERA_ORIENTATION,
      // don't set default: true here because then it would override the
      // cameras in the .skyc file if the .skyc file does not designate any
      // of the cameras as default
    },
  ],
  outdoor: [
    {
      name: DEFAULT_CAMERA_NAME_PLACEHOLDER,
      position: [-50, 0, 20], // [0, 20, 50] when converted to Three.js
      orientation: DEFAULT_CAMERA_ORIENTATION,
    },
  ],
};

/**
 * Selector that returns the data source of the currently loaded show.
 */
export const getShowDataSource = (state: RootState): ShowDataSource =>
  state.show.source ?? { type: 'object' };

/**
 * Selector that returns the specification of the currently loaded show, or
 * undefined if no show is loaded.
 */
export const getShowSpecification = (
  state: RootState
): ShowSpecification | undefined => state.show?.data ?? undefined;

/**
 * Returns the metadata of the show, if any.
 */
export const getShowMetadata = createSelector(
  getShowSpecification,
  (data): ShowMetadata =>
    (data && typeof data.meta === 'object' ? data.meta : null) ?? EMPTY_OBJECT
);

/**
 * Selector that returns the timestamp offset of the show.
 *
 * Timestamp offsets are used when the currently loaded show comes from
 * Skybrush Studio and it contains only a part of the full trajectory. In
 * such cases, the timestamps in the show file are from T=0, but the metadata
 * of the show contains an offset value that should be used whenever a timestamp
 * is formatted on the UI.
 */
export const getTimestampDisplayOffset = createSelector(
  getShowMetadata,
  (meta): number => {
    const offset = meta ? meta.timestampOffset : 0;

    if (typeof offset === 'number' && Number.isFinite(offset)) {
      return offset;
    }

    return 0;
  }
);

/**
 * Selector that returns a function that is suitable for turning a timestamp
 * (expressed in nubmer of seconds) to a timestamp that can appear on the UI,
 * taking into account any timestamp offsets that may be configured in the
 * state store for the show.
 */
export const getTimestampFormatter = createSelector(
  getTimestampDisplayOffset,
  (offset): ((value: number) => string) => {
    return offset === 0
      ? formatPlaybackTimestamp
      : (value: number) => formatPlaybackTimestamp(value + offset);
  }
);

/**
 * Returns the common show settings that apply to all drones in the currently
 * loaded show.
 */
export const getCommonShowSettings = createSelector(
  getShowSpecification,
  (spec?: ShowSpecification): ShowSettings =>
    spec && typeof spec.settings === 'object' ? spec.settings : EMPTY_OBJECT
);

/**
 * Returns the specification of the drone swarm in the currently loaded show.
 */
export const getDroneSwarmSpecification = (
  state: RootState
): readonly DroneSpecification[] => {
  const result = getShowSpecification(state)?.swarm?.drones;
  return Array.isArray(result) ? result : (EMPTY_ARRAY as DroneSpecification[]);
};

/**
 * Returns the RTH plans of all the drones in the swarm, in the same order as
 * the drones themselves. The array contains undefined for all the drones that
 * have no valid RTH plan.
 */
const getRTHPlans = createSelector(
  getShowSpecification,
  getRTHPlansFromSpecification
);

/**
 * Returns the sorted list of timestamps where the show can be aborted with
 * a collective RTH plan.
 */
export const getRTHPlanTimes = createSelector(
  getRTHPlans,
  getCollectiveRTHPlanTimes
);

/**
 * Returns whether the currently loaded show has collective RTH plans.
 */
export const hasCollectiveRTHPlans = (state: RootState): boolean =>
  getRTHPlanTimes(state).length > 0;

/**
 * Returns the time of the collective RTH plan to show instead of the base
 * show, or undefined if the base show should be shown.
 */
export const getSelectedRTHPlanTime = createSelector(
  (state: RootState) => state.show.rthPlanTime,
  getRTHPlanTimes,
  (time, times): number | undefined =>
    time !== null && times.includes(time) ? time : undefined
);

/**
 * Returns a unique ID for the currently loaded show so 3D components can
 * reset the camera position when a new show is loaded.
 */
export const getLoadedShowId = (state: RootState): number => state.show.id;

/**
 * Selector that returns the type of the show (indoor or outdoor).
 */
export const getShowEnvironmentType = (state: RootState): string =>
  getEnvironmentTypeFromSpecification(getShowSpecification(state));

/**
 * Selector that returns whether the show is indoor.
 */
export const isShowIndoor = (state: RootState) =>
  getShowEnvironmentType(state) === 'indoor';

/**
 * Selector that returns whether the show is outdoor.
 */
export const isShowOutdoor = (state: RootState) =>
  getShowEnvironmentType(state) === 'outdoor';

/**
 * Returns an array containing all the cameras from the show file,
 * or an empty array if the show has no cameras.
 */
export const getCameras = createSelector(
  getShowSpecification,
  (spec?: ShowSpecification): Camera[] =>
    spec ? getCamerasFromShowSpecification(spec) : (EMPTY_ARRAY as Camera[])
);

/**
 * Snaps the camera position to be above ground at a minimum height.
 */
const ensureHeightAboveGround = (camera: Camera, minHeight = 1): Camera =>
  Array.isArray(camera.position) && camera.position[2] < minHeight
    ? {
        ...camera,
        position: [camera.position[0], camera.position[1], minHeight],
      }
    : camera;

/**
 * Returns an array containing all the perspective cameras from the show file,
 * or an empty array if the show has no perspective cameras.
 */
export const getPerspectiveCameras = createSelector(getCameras, (cameras) =>
  cameras && cameras.length > 0
    ? cameras.filter(isProbablyPerspectiveCamera).map(ensureHeightAboveGround)
    : (EMPTY_ARRAY as Camera[])
);

/**
 * Returns an array containing all the perspective cameras from the show file,
 * or at least a fake camera if the show file has no cameras.
 */
export const getPerspectiveCamerasAndDefaultCamera = createSelector(
  getPerspectiveCameras,
  getShowEnvironmentType,
  (cameras, type) => {
    const hasDefaultCamera = Boolean(getDefaultCamera(cameras));
    return hasDefaultCamera ? cameras : [...DEFAULT_CAMERAS[type], ...cameras];
  }
);

/**
 * Returns the initial configuration of the camera in the drone show, in
 * Skybrush conventions.
 */
export const getInitialCameraConfigurationOfShow = createSelector(
  getPerspectiveCamerasAndDefaultCamera,
  (cameras): Pose => {
    // Assertion: cameras.length > 0
    const selectedCamera = getDefaultCamera(cameras) ?? cameras[0];
    return getCameraPose(selectedCamera);
  }
);

/**
 * Returns the initial configuration of the camera in the drone show, in
 * Three.js conventions.
 */
export const getInitialThreeJsCameraConfigurationOfShow = createSelector(
  getInitialCameraConfigurationOfShow,
  skybrushToThreeJsPose
);

/**
 * Returns an array containing all the cues from the show file, or an empty
 * array if the show has no cues.
 */
export const getCues = createSelector(
  getCommonShowSettings,
  (settings): readonly Cue[] => {
    const cues = settings?.cues?.items;
    return Array.isArray(cues) ? cues : (EMPTY_ARRAY as Cue[]);
  }
);

/**
 * Returns an array containing all the light programs. The array will contain
 * undefined for all the drones that have no light programs in the mission.
 */
const getLightPrograms = createSelector(
  getShowSpecification,
  (spec?: ShowSpecification) =>
    spec ? getLightProgramsFromSpecification(spec) : []
);

/**
 * Returns an array containing light program player objects for all the
 * light programs.
 *
 * When a collective RTH plan is selected, the players show the RTH color
 * after the abort time.
 */
export const getLightProgramPlayers = createSelector(
  getLightPrograms,
  getSelectedRTHPlanTime,
  (lightPrograms, abortTime) => {
    const players = lightPrograms.map(createLightProgramPlayer);
    return abortTime === undefined
      ? players
      : players.map((player) =>
          createLightProgramPlayerWithRTHPlan(player, abortTime)
        );
  }
);

/**
 * Returns an array containing all the pyro programs. The array will contain
 * undefined for all the drones that have no pyro control data in the mission.
 *
 * When a collective RTH plan is selected, pyro events after the abort time
 * are omitted.
 */
export const getPyroPrograms = createSelector(
  getShowSpecification,
  getSelectedRTHPlanTime,
  (spec?: ShowSpecification, abortTime?: number) => {
    const programs = spec ? getPyroProgramsFromSpecification(spec) : [];
    return abortTime === undefined
      ? programs
      : programs.map(
          (program) =>
            program && createPyroProgramWithRTHPlan(program, abortTime)
        );
  }
);

/**
 * Type representing a grouped pyro cue with multiple drones at the same time.
 */
export type GroupedPyroCue = {
  time: number;
  droneIndices: Set<number>;
  payloadNames: string[];
  channel?: number;
};

/**
 * Returns an array containing all pyro cues grouped by timestamp.
 * Each cue includes the timestamp, list of drone indices, and event data.
 */
export const getPyroCues = createSelector(
  getPyroPrograms,
  (pyroPrograms): readonly GroupedPyroCue[] => {
    type EventData = {
      time: number;
      droneIndex: number;
      payloadName?: string;
      channel?: number;
    };

    const allEvents: EventData[] = pyroPrograms
      .flatMap((program, droneIndex) =>
        program
          ? program.events.map(([time, channel, payloadId]) => ({
              time,
              droneIndex,
              payloadName: program.payloads[payloadId]?.name,
              channel,
            }))
          : []
      )
      .toSorted((a, b) => a.time - b.time);

    // Group events within 10-second windows
    const groupedCues: GroupedPyroCue[] = [];

    // TODO: Use `Map.groupBy` if possible!
    for (const eventData of allEvents) {
      // Find if this event belongs to an existing group
      // (within the grouping window of the group's first event)
      const group = groupedCues.find(
        (g) => eventData.time <= g.time + PYRO_GROUPING_WINDOW
      );

      if (group !== undefined) {
        // Add to existing group
        group.droneIndices.add(eventData.droneIndex);
        if (
          eventData.payloadName &&
          !group.payloadNames.includes(eventData.payloadName)
        ) {
          group.payloadNames.push(eventData.payloadName);
        }
        // Set channel if not already set (use first channel found)
        if (group.channel === undefined && eventData.channel !== undefined) {
          group.channel = eventData.channel;
        }
      } else {
        // If not added to any group, create a new group
        groupedCues.push({
          time: eventData.time,
          droneIndices: new Set([eventData.droneIndex]),
          payloadNames: eventData.payloadName ? [eventData.payloadName] : [],
          channel: eventData.channel,
        });
      }
    }

    return groupedCues;
  }
);

// TODO: use `Mark` from `@mui/material/esm/Slider/useSlider.types.d.ts`!
export type MarkData = {
  value: number;
  label?: string;
};

/**
 * Returns an object that is suitable to be passed to the playback slider
 * component to mark the important cues in the currently loaded show.
 */
export const getMarksFromShowCues = createSelector(
  getCues,
  getPyroCues,
  getSelectedRTHPlanTime,
  (cues, pyroCues, abortTime): MarkData[] => [
    // Abort time of the selected collective RTH plan
    ...(abortTime === undefined ? [] : [{ value: abortTime, label: 'RTH' }]),
    // Regular cues
    ...[...Map.groupBy(cues, (cue) => cue.time).entries()].map(
      ([time, cuesAtTime]) => ({
        value: time,
        label: cuesAtTime[0]?.name || 'Cue',
      })
    ),
    // Pyro cues
    ...pyroCues.map((cue) => {
      const channel = cue.channel !== undefined ? cue.channel + 1 : undefined;
      const payloadNames = cue.payloadNames || [];
      const payloadText = truncate(
        payloadNames.join(', '),
        MAX_PYRO_CUE_NAME_LENGTH
      );

      // Build label: "Ch 6: 30s Gold Glittering Gerb" or "Ch 6"
      const label = [
        ...(channel !== undefined ? [`Ch ${channel}`] : []),
        ...(payloadText ? [payloadText] : []),
      ].join(': ');

      return {
        value: cue.time,
        label: label || undefined,
      };
    }),
  ]
);

/**
 * Returns the names of the drones in the currently loaded show.
 */
export const getNamesOfDronesInShow = createSelector(
  getDroneSwarmSpecification,
  (swarm): string[] =>
    swarm.map((drone, index) =>
      String(drone?.settings?.name ?? `Drone ${formatDroneIndex(index)}`)
    )
);

/**
 * Returns the number of drones in the currently loaded show.
 */
export const getNumberOfDronesInShow = createSelector(
  getDroneSwarmSpecification,
  (swarm) => swarm.length
);

/**
 * Returns an array containing all the trajectories of the base show. The array
 * will contain undefined for all the drones that have no fixed trajectories in
 * the mission.
 */
const getBaseTrajectories = createSelector(
  getShowSpecification,
  (spec?: ShowSpecification) =>
    spec ? getTrajectoriesFromSpecification(spec) : []
);

/**
 * Returns an array containing all the trajectories to show. These are the
 * trajectories of the base show, or the trajectories of the selected
 * collective RTH plan. The array will contain undefined for all the drones
 * that have no fixed trajectories in the mission.
 */
const getTrajectories = createSelector(
  getBaseTrajectories,
  getRTHPlans,
  getSelectedRTHPlanTime,
  (trajectories, plans, abortTime) =>
    abortTime === undefined
      ? trajectories
      : trajectories.map(
          (trajectory, index) =>
            trajectory &&
            createTrajectoryWithRTHPlan(trajectory, plans[index], abortTime)
        )
);

// TODO: The empty trajectory is no longer valid according to the schema.
const EMPTY_TRAJECTORY: Readonly<Trajectory> = Object.freeze({
  version: 1,
  points: [],
}) as any as Trajectory;

/**
 * Returns an array containing trajectory player objects for all the
 * trajectories.
 */
export const getTrajectoryPlayers = createSelector(
  getTrajectories,
  (trajectories) =>
    trajectories.map((t) => createTrajectoryPlayer(t ?? EMPTY_TRAJECTORY))
);

/**
 * Returns an array containing all the yaw controls. The array will contain
 * undefined for all the drones that have no yaw control data in the mission.
 */
const getYawControls = createSelector(
  getShowSpecification,
  (spec?: ShowSpecification) =>
    spec ? getYawControlsFromSpecification(spec) : []
);

/**
 * Returns whether at least one drone in the currently loaded show
 * has pyro control data.
 */
export const hasPyroControl = createSelector(getPyroPrograms, (pyroPrograms) =>
  pyroPrograms.some((pp) => pp !== undefined)
);

/**
 * Returns whether at least one drone in the currently loaded show
 * has yaw control data.
 */
export const hasYawControl = createSelector(getYawControls, (yawControls) =>
  yawControls.some((yc) => yc !== undefined)
);

/**
 * Returns an array containing yaw control player objects
 * for all the yaw controls.
 */
export const getYawControlPlayers = createSelector(
  getYawControls,
  (yawControls) => yawControls.map((yc) => yc && createYawControlPlayer(yc))
);

/**
 * Returns the total duration of the show, in seconds, calculated as the
 * duration of the longest trajectory in the swarm.
 */
export const getShowDuration = createSelector(
  getTrajectories,
  (trajectories): number =>
    trajectories.reduce(
      (result, trajectory) =>
        trajectory
          ? Math.max(result, getTrajectoryDuration(trajectory))
          : result,
      0
    )
);

/**
 * Returns the total duration of the show, as a human-readable string.
 */
export const getShowDurationAsString = createSelector(
  getShowDuration,
  getTimestampFormatter,
  (duration, formatter) => formatter(duration)
);

/**
 * Returns whether there is a show file currently loaded.
 */
export const hasLoadedShowFile = (state: RootState) =>
  Boolean(getShowSpecification(state));

/**
 * Returns a suitable title string for the current show file.
 */
export const getShowTitle = createSelector(
  hasLoadedShowFile,
  getShowMetadata,
  getNumberOfDronesInShow,
  (hasLoadedShow, meta, droneCount) =>
    hasLoadedShow
      ? meta?.title
        ? String(meta.title)
        : `Show with ${droneCount} drones`
      : 'No show loaded'
);

/**
 * Returns the binary data of the embedded terrain model and its transform, if
 * the show has a terrain model and its data was loaded.
 */
export const getTerrainModel = createSelector(getShowSpecification, (show) => {
  const terrain = show?.environment?.terrain;
  const data = terrain?.model.data;
  if (!(data instanceof Uint8Array)) return undefined;

  const t = terrain?.transform;
  return {
    data,
    position: t?.position ?? ([0, 0, 0] as const),
    rotation: t?.rotation ?? ([1, 0, 0, 0] as const), // WXYZ
    scale: t?.scale ?? ([1, 1, 1] as const),
  };
});

/**
 * Returns whether the show has a terrain model that can be displayed.
 */
export const hasTerrainModel = (state: RootState): boolean =>
  getTerrainModel(state) !== undefined;

/**
 * Returns whether we are currently loading a show file.
 */
export const isLoadingShowFile = (state: RootState) =>
  Boolean(state.show.loading);

/**
 * Returns whetner the last loading attempt of a show ended with an error.
 */
export const lastLoadingAttemptFailed = (state: RootState) =>
  Boolean(state.show.error);

/**
 * Returns the center of the axis-aligned bounding box of all the drones at
 * the current playback position.
 */
export const getCenterOfBoundingBoxOfDronesAt = (
  state: RootState,
  time: number
): [number, number, number] | undefined => {
  const players: TrajectoryPlayer[] = getTrajectoryPlayers(state);
  const boundingBox = {
    count: 0,
    max: [
      Number.NEGATIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ],
    min: [
      Number.POSITIVE_INFINITY,
      Number.POSITIVE_INFINITY,
      Number.POSITIVE_INFINITY,
    ],
  };
  const position = { x: 0, y: 0, z: 0 };

  for (const player of players) {
    player.getPositionAt(time, position);

    if (
      !Number.isFinite(position.x) ||
      !Number.isFinite(position.y) ||
      !Number.isFinite(position.z)
    ) {
      continue;
    }

    boundingBox.max[0] = Math.max(boundingBox.max[0], position.x);
    boundingBox.max[1] = Math.max(boundingBox.max[1], position.y);
    boundingBox.max[2] = Math.max(boundingBox.max[2], position.z);
    boundingBox.min[0] = Math.min(boundingBox.min[0], position.x);
    boundingBox.min[1] = Math.min(boundingBox.min[1], position.y);
    boundingBox.min[2] = Math.min(boundingBox.min[2], position.z);
    boundingBox.count++;
  }

  if (boundingBox.count) {
    return [
      (boundingBox.min[0] + boundingBox.max[0]) / 2,
      (boundingBox.min[1] + boundingBox.max[1]) / 2,
      (boundingBox.min[2] + boundingBox.max[2]) / 2,
    ];
  }

  return undefined;
};
