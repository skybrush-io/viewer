import { useTranslation } from 'react-i18next';

import Home from '@mui/icons-material/Home';
import Chip from '@mui/material/Chip';

import { getTimestampFormatter } from '~/features/show/selectors';
import { useAppSelector } from '~/hooks/store';

import { getRTHPlanTimes, getSelectedRTHPlanTime } from './selectors';

/**
 * Chip that shows which ending of the show is currently used: the full show
 * or one of its collective return-to-home plans. Renders nothing for shows
 * without collective RTH plans.
 */
export default function ShowEndingChip() {
  const times = useAppSelector(getRTHPlanTimes);
  const selectedTime = useAppSelector(getSelectedRTHPlanTime);
  const formatter = useAppSelector(getTimestampFormatter);
  const { t } = useTranslation();

  if (times.length === 0) {
    return null;
  }

  const isFullShow = selectedTime === undefined;

  return (
    <Chip
      icon={<Home />}
      color={isFullShow ? 'default' : 'warning'}
      variant='outlined'
      label={
        isFullShow
          ? t('inspector.showEnding.baseShow')
          : t('inspector.showEnding.abortAt', {
              time: formatter(selectedTime),
            })
      }
    />
  );
}
