/**
 * @file Slice of the state object that stores which collective return-to-home
 * plan of the show is being viewed instead of the base show.
 *
 * This state is kept separate from the `show` slice. The development-mode
 * serializability check of Redux Toolkit walks the entire show specification
 * whenever the `show` slice changes, which takes several hundred milliseconds
 * for large shows.
 */

import {
  type ActionReducerMapBuilder,
  type PayloadAction,
  createSlice,
} from '@reduxjs/toolkit';

import { clearLoadedShow } from '~/features/show/slice';

type CollectiveRTHSliceState = {
  /// Time of the collective return-to-home plan to show instead of the
  /// base show, or null to show the base show.
  planTime: number | null;
};

const initialState: CollectiveRTHSliceState = {
  planTime: null,
};

const { actions, reducer } = createSlice({
  name: 'collectiveRTH',
  initialState,
  reducers: {
    setRTHPlanTime(state, action: PayloadAction<number | null>) {
      state.planTime = action.payload;
    },
  },

  extraReducers(builder: ActionReducerMapBuilder<CollectiveRTHSliceState>) {
    builder.addCase(clearLoadedShow, (state) => {
      state.planTime = null;
    });
  },
});

export const { setRTHPlanTime } = actions;

export default reducer;
