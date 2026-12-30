import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { connect } from 'react-redux';

import FormatSize from '@mui/icons-material/FormatSize';
import Safety from '@mui/icons-material/GppGood';
import GridOn from '@mui/icons-material/GridOn';
import Label from '@mui/icons-material/Label';
import Navigation from '@mui/icons-material/Navigation';
import ThreeDRotation from '@mui/icons-material/ThreeDRotation';
import Box from '@mui/material/Box';
import ToggleButton from '@mui/material/ToggleButton';
import { Tooltip } from '@skybrush/mui-components';

import {
  toggleAxes,
  toggleGrid,
  toggleLabels,
  toggleSafetyIssueHighlights,
  toggleScaleLabels,
  toggleYaw,
} from '~/features/settings/actions';
import { shouldHighlightSafetyIssues } from '~/features/settings/selectors';
import type { RootState } from '~/store';

type SettingToggleButtonProps = {
  readonly disabled?: boolean;
  readonly icon: ReactElement;
  readonly label: string;
  readonly onToggle: () => void;
  readonly selected: boolean;
};

/**
 * Circular toggle button with an icon and a tooltip.
 */
const SettingToggleButton = ({
  disabled,
  icon,
  label,
  onToggle,
  selected,
}: SettingToggleButtonProps) => (
  <Tooltip content={label}>
    {/* Disabled buttons do not fire mouse events; the wrapper shows the
        tooltip in this case as well */}
    <span>
      <ToggleButton
        aria-label={label}
        color='primary'
        disabled={disabled}
        selected={selected}
        size='small'
        sx={{ borderRadius: '25%' }}
        value={label}
        onChange={() => {
          onToggle();
        }}
      >
        {icon}
      </ToggleButton>
    </span>
  </Tooltip>
);

type ThreeDViewSettingTogglesProps = {
  readonly highlightSafetyIssues: boolean;
  readonly onToggleAxes: () => void;
  readonly onToggleGrid: () => void;
  readonly onToggleLabels: () => void;
  readonly onToggleSafetyIssueHighlights: () => void;
  readonly onToggleScaleLabels: () => void;
  readonly onToggleYaw: () => void;
  readonly scaleLabels: boolean;
  readonly showAxes: boolean;
  readonly showGrid: boolean;
  readonly showLabels: boolean;
  readonly showYaw: boolean;
};

const ThreeDViewSettingToggles = ({
  highlightSafetyIssues,
  onToggleAxes,
  onToggleGrid,
  onToggleLabels,
  onToggleSafetyIssueHighlights,
  onToggleScaleLabels,
  onToggleYaw,
  scaleLabels,
  showAxes,
  showGrid,
  showLabels,
  showYaw,
}: ThreeDViewSettingTogglesProps) => {
  const { t } = useTranslation();
  return (
    <Box
      sx={{ display: 'flex', justifyContent: 'space-between', px: 2, py: 1 }}
    >
      <SettingToggleButton
        icon={<ThreeDRotation />}
        label={t('settings.showAxes')}
        selected={showAxes}
        onToggle={onToggleAxes}
      />
      <SettingToggleButton
        icon={<GridOn />}
        label={t('settings.showGrid')}
        selected={showGrid}
        onToggle={onToggleGrid}
      />
      <SettingToggleButton
        icon={<Label />}
        label={t('settings.showLabels')}
        selected={showLabels}
        onToggle={onToggleLabels}
      />
      <SettingToggleButton
        disabled={!showLabels}
        icon={<FormatSize />}
        label={t('settings.scaleLabels')}
        selected={showLabels && scaleLabels}
        onToggle={onToggleScaleLabels}
      />
      <SettingToggleButton
        icon={<Navigation />}
        label={t('settings.showYaw')}
        selected={showYaw}
        onToggle={onToggleYaw}
      />
      <SettingToggleButton
        icon={<Safety />}
        label={t('settings.highlightSafetyIssues')}
        selected={highlightSafetyIssues}
        onToggle={onToggleSafetyIssueHighlights}
      />
    </Box>
  );
};

export default connect(
  // mapStateToProps
  (state: RootState) => ({
    highlightSafetyIssues: shouldHighlightSafetyIssues(state),
    scaleLabels: Boolean(state.settings.threeD.scaleLabels),
    showAxes: Boolean(state.settings.threeD.axes),
    showGrid: state.settings.threeD.grid !== 'none',
    showLabels: Boolean(state.settings.threeD.showLabels),
    showYaw: Boolean(state.settings.threeD.showYaw),
  }),
  // mapDispatchToProps
  {
    onToggleAxes: toggleAxes,
    onToggleGrid: toggleGrid,
    onToggleLabels: toggleLabels,
    onToggleSafetyIssueHighlights: toggleSafetyIssueHighlights,
    onToggleScaleLabels: toggleScaleLabels,
    onToggleYaw: toggleYaw,
  }
)(ThreeDViewSettingToggles);
