import { useTranslation } from 'react-i18next';

import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';

import { Tooltip } from '@skybrush/mui-components';

import { getTimestampFormatter } from '~/features/show/selectors';
import { useAppDispatch, useAppSelector } from '~/hooks/store';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
} from '~/views/player/sidebar/Accordion';

import {
  selectAdjacentRTHPlan,
  selectRTHPlanAtPlaybackPosition,
} from './actions';
import { getRTHPlanTimes, getSelectedRTHPlanTime } from './selectors';
import { setRTHPlanTime } from './slice';

/**
 * Accordion that lets the user switch between the full show and one of the
 * collective return-to-home plans of the show.
 *
 * The picker steps through the full show and the collective RTH plans in
 * chronological order. The buttons below the picker cover the most common
 * cases: aborting the show at the playhead and returning to the full show.
 */
export default function ShowEndingAccordion() {
  const dispatch = useAppDispatch();
  const times = useAppSelector(getRTHPlanTimes);
  const selectedTime = useAppSelector(getSelectedRTHPlanTime);
  const formatter = useAppSelector(getTimestampFormatter);
  const { t } = useTranslation();

  if (times.length === 0) {
    return null;
  }

  const isFullShow = selectedTime === undefined;
  const hasPrevious = !isFullShow;
  const hasNext = isFullShow || selectedTime < times.at(-1)!;

  return (
    <Accordion>
      <AccordionSummary>{t('inspector.showEnding.summary')}</AccordionSummary>
      <AccordionDetails sx={{ px: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <Tooltip content={t('inspector.showEnding.previousPlan')}>
            <span>
              <IconButton
                size='small'
                disabled={!hasPrevious}
                onClick={() => dispatch(selectAdjacentRTHPlan(-1))}
              >
                <ChevronLeft />
              </IconButton>
            </span>
          </Tooltip>
          <Typography variant='body2' sx={{ flex: 1, textAlign: 'center' }}>
            {isFullShow
              ? t('inspector.showEnding.baseShow')
              : t('inspector.showEnding.abortAt', {
                  time: formatter(selectedTime),
                })}
          </Typography>
          <Tooltip content={t('inspector.showEnding.nextPlan')}>
            <span>
              <IconButton
                size='small'
                disabled={!hasNext}
                onClick={() => dispatch(selectAdjacentRTHPlan(1))}
              >
                <ChevronRight />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, pt: 1 }}>
          <Button
            size='small'
            variant='outlined'
            sx={{ flex: '1 1 auto' }}
            onClick={() => dispatch(selectRTHPlanAtPlaybackPosition())}
          >
            {t('inspector.showEnding.rthFromHere')}
          </Button>
          <Button
            size='small'
            variant='outlined'
            disabled={isFullShow}
            sx={{ flex: '1 1 auto' }}
            onClick={() => dispatch(setRTHPlanTime(null))}
          >
            {t('inspector.showEnding.resetToFullShow')}
          </Button>
        </Box>
      </AccordionDetails>
    </Accordion>
  );
}
