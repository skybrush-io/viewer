import { getElapsedSecondsGetter } from '~/features/playback/selectors';
import type { AppThunk } from '~/store';

import { getRTHPlanTimes, getSelectedRTHPlanTime } from './selectors';
import { setRTHPlanTime } from './slice';

/**
 * Selects the first collective RTH plan that is not earlier than the current
 * playback position. Selects the last RTH plan if the playback position is
 * after all of them.
 */
export const selectRTHPlanAtPlaybackPosition =
  (): AppThunk => (dispatch, getState) => {
    const state = getState();
    const times = getRTHPlanTimes(state);
    const position = getElapsedSecondsGetter(state)();
    const time = times.find((item) => item >= position) ?? times.at(-1);

    if (time !== undefined) {
      dispatch(setRTHPlanTime(time));
    }
  };

/**
 * Switches back to the full show if a collective RTH plan is selected.
 * Otherwise selects the first collective RTH plan that is not earlier than
 * the current playback position.
 */
export const toggleRTHPlanAtPlaybackPosition =
  (): AppThunk => (dispatch, getState) => {
    if (getSelectedRTHPlanTime(getState()) === undefined) {
      dispatch(selectRTHPlanAtPlaybackPosition());
    } else {
      dispatch(setRTHPlanTime(null));
    }
  };

/**
 * Steps to the previous or next show ending. The list of endings starts with
 * the full show, followed by the collective RTH plans in chronological order.
 *
 * @param direction  -1 to select the previous ending, 1 to select the next one
 */
export const selectAdjacentRTHPlan =
  (direction: -1 | 1): AppThunk =>
  (dispatch, getState) => {
    const state = getState();
    const times = getRTHPlanTimes(state);
    const selectedTime = getSelectedRTHPlanTime(state);

    // Index 0 is the full show; plan times start at index 1
    const index =
      selectedTime === undefined ? 0 : times.indexOf(selectedTime) + 1;
    const newIndex = index + direction;
    if (newIndex === 0) {
      dispatch(setRTHPlanTime(null));
    } else if (newIndex > 0 && newIndex <= times.length) {
      dispatch(setRTHPlanTime(times[newIndex - 1]));
    }
  };
