/**
 * @file Slice of the state object that stores the settings of the viewer.
 */

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import config from 'config';

import {
  DEFAULT_COLOR_SCHEME,
  DEFAULT_DRONE_MODEL,
  DEFAULT_PLAYBACK_FPS,
} from '~/constants';

import type { ColorScheme, DroneModelType } from './types';

type SettingsSliceState = {
  general: {
    language: string;
  };
  playback: {
    fps: number;
  };
  threeD: {
    scenery: 'disabled' | 'auto' | 'day' | 'night' | 'indoor';
    axes: boolean;
    grid: 'none' | '1x1' | '2x2';
    quality: 'low' | 'medium' | 'high';
    scaleLabels: boolean;
    showLabels: boolean;
    showStatistics: boolean;
    showYaw: boolean;
    droneRadius?: number;
    droneModel?: DroneModelType;
    colorScheme?: ColorScheme;
    highlightSafetyIssues?: boolean;
  };
  validation: {
    syncCharts: boolean;
  };
};

const initialState: SettingsSliceState = {
  general: {
    // The current language of the app
    language: config.language.default,
  },

  playback: {
    // Simulated number of frames per second to use for the playback slider.
    fps: DEFAULT_PLAYBACK_FPS,
  },

  threeD: {
    // Scenery to use in the 3D view
    scenery: 'auto',

    // Whether to show the coordinate system axes in 3D view.
    axes: false,

    // Whether to show grid lines on the ground in 3D view. Values correspond
    // to the 'grid' setting of aframe-environment-component; currently we
    // support 'none', '1x1' and '2x2'
    grid: 'none',

    // Rendering quality of the 3D view (low, medium or high)
    quality: 'medium',

    // Whether to scale the labels such that the ones that are farther from the
    // camera in the scene are larger to compensate for the distance
    scaleLabels: false,

    // Whether to show statistics about the rendering in an overlay
    showStatistics: false,

    // Whether to show the labels above the drones in the 3D view
    showLabels: false,

    // Whether to show yaw markers sitcking out of the drones in the 3D view
    showYaw: false,

    // Size of drones for outdoor shows
    droneRadius: 1,

    // Drone model to use in the 3D view
    droneModel: DEFAULT_DRONE_MODEL,

    // Color scheme of the drones in the 3D view
    colorScheme: DEFAULT_COLOR_SCHEME,

    // Whether to highlight the drones that violate the safety limits of the
    // show in the 3D view
    highlightSafetyIssues: false,
  },

  validation: {
    // Whether to synchronize the hover and zoom states of the charts
    syncCharts: false,
  },
};

const { actions, reducer } = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    updateAppSettings: {
      prepare: (
        category: keyof SettingsSliceState,
        updates: Record<string, any>
      ) => ({
        payload: { category, updates },
      }),

      reducer(
        state,
        action: PayloadAction<{
          category: keyof SettingsSliceState;
          updates: Record<string, any>;
        }>
      ) {
        const { category, updates } = action.payload;
        const state_ = state as any;

        state_[category] ??= {};
        Object.assign(state_[category], updates);
      },
    },
  },
});

export const { updateAppSettings } = actions;

export default reducer;
