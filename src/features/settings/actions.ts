import { DEFAULT_PLAYBACK_FPS } from '~/constants';
import { isSupportedFrameRate } from '~/features/playback/types';
import type { AppThunk } from '~/store';
import type { SceneryType } from '~/views/player/Scenery';

import { shouldSynchronizeValidationCharts } from './selectors';
import { updateAppSettings } from './slice';
import type { ColorScheme, DroneModelType } from './types';

export const setColorScheme = (colorScheme: ColorScheme) =>
  updateAppSettings('threeD', { colorScheme });

export const setDroneRadius = (droneRadius: number) =>
  updateAppSettings('threeD', { droneRadius });

export const setDroneModel = (droneModel: DroneModelType) =>
  updateAppSettings('threeD', { droneModel });

export const setLanguage = (language: string) =>
  updateAppSettings('general', { language });

export const setScenery = (scenery: SceneryType) =>
  updateAppSettings('threeD', { scenery });

export const setSimulatedPlaybackFrameRate = (fps: number) =>
  updateAppSettings('playback', {
    fps: isSupportedFrameRate(fps) ? fps : DEFAULT_PLAYBACK_FPS,
  });

export const toggleAxes = (): AppThunk => (dispatch, getState) => {
  const state = getState();
  const { axes } = state.settings.threeD;

  dispatch(updateAppSettings('threeD', { axes: !axes }));
};

export const toggleGrid = (): AppThunk => (dispatch, getState) => {
  const state = getState();
  const { grid } = state.settings.threeD;

  dispatch(
    updateAppSettings('threeD', { grid: grid === 'none' ? '1x1' : 'none' })
  );
};

export const toggleLabels = (): AppThunk => (dispatch, getState) => {
  const state = getState();
  const { showLabels } = state.settings.threeD;

  dispatch(updateAppSettings('threeD', { showLabels: !showLabels }));
};

export const toggleYaw = (): AppThunk => (dispatch, getState) => {
  const state = getState();
  const { showYaw } = state.settings.threeD;

  dispatch(updateAppSettings('threeD', { showYaw: !showYaw }));
};

export const toggleSafetyIssueHighlights =
  (): AppThunk => (dispatch, getState) => {
    const state = getState();
    const { highlightSafetyIssues } = state.settings.threeD;

    dispatch(
      updateAppSettings('threeD', {
        highlightSafetyIssues: !highlightSafetyIssues,
      })
    );
  };

export const toggleScaleLabels = (): AppThunk => (dispatch, getState) => {
  const state = getState();
  const { scaleLabels } = state.settings.threeD;

  dispatch(updateAppSettings('threeD', { scaleLabels: !scaleLabels }));
};

export const toggleSyncCharts = (): AppThunk => (dispatch, getState) => {
  const state = getState();
  const syncCharts = shouldSynchronizeValidationCharts(state);

  dispatch(updateAppSettings('validation', { syncCharts: !syncCharts }));
};
