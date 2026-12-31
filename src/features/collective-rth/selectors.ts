import { createSelector } from '@reduxjs/toolkit';

import {
  getCollectiveRTHPlanTimes,
  getRTHPlansFromSpecification,
} from '@skybrush/show-format';

import type { RootState } from '~/store';

/**
 * Returns the RTH plans of all the drones in the swarm, in the same order as
 * the drones themselves. The array contains undefined for all the drones that
 * have no valid RTH plan.
 *
 * The show specification is read from the state directly. Importing
 * `getShowSpecification()` would create an import cycle because the show
 * selectors depend on the selectors in this module.
 */
export const getRTHPlans = createSelector(
  (state: RootState) => state.show.data ?? undefined,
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
 * Returns the time of the collective RTH plan to show instead of the base
 * show, or undefined if the base show should be shown. Plan times that do
 * not exist in the current show are ignored.
 */
export const getSelectedRTHPlanTime = createSelector(
  (state: RootState) => state.collectiveRTH.planTime,
  getRTHPlanTimes,
  (time, times): number | undefined =>
    time !== null && times.includes(time) ? time : undefined
);
