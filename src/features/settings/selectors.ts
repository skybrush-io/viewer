import config from 'config';

import {
  DEFAULT_COLOR_SCHEME,
  DEFAULT_DRONE_MODEL,
  DEFAULT_PLAYBACK_FPS,
} from '~/constants';
import { isSupportedFrameRate } from '~/features/playback/types';
import type { RootState } from '~/store';

import { isValidColorScheme, type ColorScheme } from './types';

export const shouldShowPlaybackHintButton = () => config.buttons.playbackHint;
export const shouldUseWelcomeScreen = () => config.useWelcomeScreen;

export const getDroneModel = (state: RootState) =>
  state.settings.threeD.droneModel ?? DEFAULT_DRONE_MODEL;

export const getColorScheme = (state: RootState): ColorScheme => {
  const scheme = state.settings.threeD.colorScheme;
  return scheme && isValidColorScheme(scheme) ? scheme : DEFAULT_COLOR_SCHEME;
};

export const shouldHighlightSafetyIssues = (state: RootState) =>
  Boolean(state.settings.threeD.highlightSafetyIssues);

export const getRawDroneRadiusSetting = (state: RootState) => {
  return state.settings.threeD.droneRadius ?? 1;
};

export const getLanguage = (state: RootState) =>
  state.settings.general?.language ?? config.language.default;

export const getScenery = (state: RootState) => state.settings.threeD.scenery;

export const getSimulatedPlaybackFrameRate = (state: RootState) => {
  const fps = state.settings.playback?.fps ?? DEFAULT_PLAYBACK_FPS;
  return isSupportedFrameRate(fps) ? fps : DEFAULT_PLAYBACK_FPS;
};

export const getPlaybackSliderStepSize = (state: RootState) =>
  1 / getSimulatedPlaybackFrameRate(state);

export const shouldSynchronizeValidationCharts = (state: RootState) =>
  state.settings.validation?.syncCharts ?? false;
