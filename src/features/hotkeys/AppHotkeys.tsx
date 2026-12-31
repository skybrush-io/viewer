import { configure as configureHotkeys, GlobalHotKeys } from 'react-hotkeys';
import { connect } from 'react-redux';

import { toggleMuted } from '~/features/audio/slice';
import {
  adjustPlaybackPositionBy,
  rewind,
  togglePlayback,
} from '~/features/playback/actions';
import {
  selectAdjacentRTHPlan,
  toggleRTHPlanAtPlaybackPosition,
} from '~/features/collective-rth/actions';
import { switchToCameraByIndex } from '~/features/three-d/actions';
import type { AppDispatch, RootState } from '~/store';

import { keyMap } from './keymap';
import { getActiveHotkeyScope } from './selectors';
import { showHotkeyDialog } from './slice';
import type { HotkeyHandler } from './types';
import {
  bindHotkeyHandlers,
  filterKeyMapByScope,
  onlyWhenNoButtonIsFocused,
} from './utils';

configureHotkeys({
  // Needed to match '?' when it is actually 'Shift+?' (as it requires Shift
  // to be pressed). Also needed to handle modifier keys in the keyboard
  // handler without having to specify all possible modifier combinations in
  // advance.
  allowCombinationSubmatches: true,

  // Cue controls and RTH plan stepping are useful to repeat while held down.
  // Other actions should remain single-shot, which is enforced in
  // bindHotkeyHandlers below.
  ignoreRepeatedEventsWhenKeyHeldDown: false,

  // Uncomment the next line for debugging problems with hotkeys
  // logLevel: 'debug',
});

type AppHotkeysProps<ScopeType = string> = {
  readonly activeHotkeyScope: ScopeType;
  readonly handlers: Record<string, HotkeyHandler>;
};

const AppHotkeys = ({ activeHotkeyScope, handlers }: AppHotkeysProps) => {
  const filteredKeyMap = filterKeyMapByScope(keyMap, activeHotkeyScope) as any;
  return (
    <GlobalHotKeys allowChanges keyMap={filteredKeyMap} handlers={handlers} />
  );
};

const getCueStepAndUnit = (
  event?: KeyboardEvent
): [number, 'frames' | 'seconds'] => {
  // Logic is modelled based on Inkscape's move operator:
  // Alt forces the base distance to the smallest movement possible, while
  // Shift multiplies the distance by 10. The default nudge distance is 1 second.
  return [event?.shiftKey ? 10 : 1, event?.altKey ? 'frames' : 'seconds'];
};

export default connect(
  // mapStateToProps
  (state: RootState) => ({
    activeHotkeyScope: getActiveHotkeyScope(state),
  }),
  // mapDispatchToProps
  (dispatch: AppDispatch) => ({
    handlers: bindHotkeyHandlers(
      {
        CUE_BACKWARD: (event?: KeyboardEvent) => {
          const [delta, unit] = getCueStepAndUnit(event);
          return adjustPlaybackPositionBy(-delta, unit, { snapToFrames: true });
        },
        CUE_FORWARD: (event?: KeyboardEvent) => {
          const [delta, unit] = getCueStepAndUnit(event);
          return adjustPlaybackPositionBy(delta, unit, { snapToFrames: true });
        },
        REWIND: rewind,
        SELECT_DEFAULT_CAMERA: () => switchToCameraByIndex(0),
        SELECT_FIRST_CAMERA: () => switchToCameraByIndex(1),
        SELECT_SECOND_CAMERA: () => switchToCameraByIndex(2),
        SELECT_THIRD_CAMERA: () => switchToCameraByIndex(3),
        SELECT_FOURTH_CAMERA: () => switchToCameraByIndex(4),
        SELECT_FIFTH_CAMERA: () => switchToCameraByIndex(5),
        SELECT_NEXT_RTH_PLAN: () => selectAdjacentRTHPlan(1),
        SELECT_PREVIOUS_RTH_PLAN: () => selectAdjacentRTHPlan(-1),
        SHOW_HOTKEY_DIALOG: () => showHotkeyDialog(),
        TOGGLE_MUTED: () => toggleMuted(),
        TOGGLE_PLAYBACK: onlyWhenNoButtonIsFocused<AppDispatch>(togglePlayback),
        TOGGLE_RTH_PLAN: () => toggleRTHPlanAtPlaybackPosition(),
      },
      {},
      dispatch,
      [
        'CUE_BACKWARD',
        'CUE_FORWARD',
        'SELECT_NEXT_RTH_PLAN',
        'SELECT_PREVIOUS_RTH_PLAN',
      ]
    ),
  })
)(AppHotkeys);
