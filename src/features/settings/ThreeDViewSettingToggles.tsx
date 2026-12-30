import { connect } from 'react-redux';

import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Switch from '@mui/material/Switch';

import { useTranslation } from 'react-i18next';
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
    <>
      <ListItem>
        <Switch
          color='primary'
          edge='start'
          checked={showAxes}
          onChange={onToggleAxes}
        />
        <ListItemText primary={t('settings.showAxes')} />
      </ListItem>

      <ListItem>
        <Switch
          color='primary'
          edge='start'
          checked={showGrid}
          onChange={onToggleGrid}
        />
        <ListItemText primary={t('settings.showGrid')} />
      </ListItem>

      <ListItem>
        <Switch
          color='primary'
          edge='start'
          checked={showLabels}
          onChange={onToggleLabels}
        />
        <ListItemText primary={t('settings.showLabels')} />
      </ListItem>

      {showLabels && (
        <ListItem>
          <Switch
            color='primary'
            edge='start'
            checked={scaleLabels}
            onChange={onToggleScaleLabels}
          />
          <ListItemText primary={t('settings.scaleLabels')} />
        </ListItem>
      )}

      <ListItem>
        <Switch
          color='primary'
          edge='start'
          checked={showYaw}
          onChange={onToggleYaw}
        />
        <ListItemText primary={t('settings.showYaw')} />
      </ListItem>

      <ListItem>
        <Switch
          color='primary'
          edge='start'
          checked={highlightSafetyIssues}
          onChange={onToggleSafetyIssueHighlights}
        />
        <ListItemText primary={t('settings.highlightSafetyIssues')} />
      </ListItem>
    </>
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
