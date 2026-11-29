import type React from 'react';
import { useCallback, useState } from 'react';
import { connect } from 'react-redux';

import Box from '@mui/material/Box';
import Fade from '@mui/material/Fade';
import { styled } from '@mui/material/styles';

import { PLAYER_SIDEBAR_WIDTH } from '~/constants';
import { isSidebarOpen } from '~/features/sidebar/slice';
import { useAppSelector } from '~/hooks/store';
import type { RootState } from '~/store';

import BottomOverlay from './BottomOverlay';
import TopOverlay from './TopOverlay';

const OverlayContainer = styled(Box, {
  shouldForwardProp: (prop) => prop !== 'sidebarOpen',
})<{ sidebarOpen: boolean }>(({ sidebarOpen, theme }) => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: sidebarOpen ? PLAYER_SIDEBAR_WIDTH : 0,
  bottom: 0,
  transition: theme.transitions.create(['right'], {
    duration: theme.transitions.duration.enteringScreen,
  }),
  pointerEvents: 'none',
}));

/**
 * Tracks whether the user is operating the controls of the overlays with the
 * keyboard.
 *
 * The overlays fade out when the mouse stops moving. A hidden control loses
 * the keyboard focus. This would break keyboard interaction with the playback
 * slider (e.g., stepping with the arrow keys) after a few seconds. We keep the
 * overlays visible while a control inside them has the focus and the user has
 * interacted with it via the keyboard. Focusing a slider also counts, even
 * with the mouse, because sliders are meant to be adjusted with the keyboard
 * once focused. Clicking a button does not count. Buttons keep the focus after
 * a click, and the overlays would never fade out after the user clicks the
 * play button.
 */
const useKeyboardEngagement = () => {
  const [engaged, setEngaged] = useState(false);

  const onFocus = useCallback((event: React.FocusEvent) => {
    if (event.target.matches(':focus-visible, input[type="range"]')) {
      setEngaged(true);
    }
  }, []);

  const onKeyDown = useCallback(() => {
    setEngaged(true);
  }, []);

  const onBlur = useCallback((event: React.FocusEvent) => {
    const nextFocused = event.relatedTarget;
    if (
      !(nextFocused instanceof Node) ||
      !event.currentTarget.contains(nextFocused)
    ) {
      setEngaged(false);
    }
  }, []);

  return { engaged, handlers: { onBlur, onFocus, onKeyDown } };
};

const Overlays = ({ visible = false }: { readonly visible: boolean }) => {
  const sidebarOpen = useAppSelector(isSidebarOpen);
  const { engaged, handlers } = useKeyboardEngagement();
  const shown = visible || engaged;

  return (
    <OverlayContainer sidebarOpen={sidebarOpen} {...handlers}>
      <Fade in={shown}>
        <TopOverlay />
      </Fade>
      <Fade in={shown}>
        <BottomOverlay />
      </Fade>
    </OverlayContainer>
  );
};

export default connect(
  // mapStateToProps
  (state: RootState) => ({
    visible: state.threeD.overlays.visible,
  }),
  // mapDispatchToProps
  {}
)(Overlays);
