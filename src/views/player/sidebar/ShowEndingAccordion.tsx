import { useTranslation } from 'react-i18next';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';

import { selectRTHPlanAtPlaybackPosition } from '~/features/show/actions';
import {
  getRTHPlanTimes,
  getSelectedRTHPlanTime,
  getTimestampFormatter,
} from '~/features/show/selectors';
import { setRTHPlanTime } from '~/features/show/slice';
import { useAppDispatch, useAppSelector } from '~/hooks/store';

import { Accordion, AccordionDetails, AccordionSummary } from './Accordion';

const BASE_SHOW = 'base';

/**
 * Accordion that lets the user choose between the base show and one of the
 * collective return-to-home plans of the show.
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

  return (
    <Accordion defaultExpanded>
      <AccordionSummary>{t('inspector.showEnding.summary')}</AccordionSummary>
      <AccordionDetails>
        <FormControl fullWidth variant='filled'>
          <InputLabel id='sidebar-show-ending-label'>
            {t('inspector.showEnding.label')}
          </InputLabel>
          <Select
            labelId='sidebar-show-ending-label'
            id='sidebar-show-ending'
            value={
              selectedTime === undefined ? BASE_SHOW : String(selectedTime)
            }
            onChange={(event) => {
              const { value } = event.target;
              dispatch(
                setRTHPlanTime(value === BASE_SHOW ? null : Number(value))
              );
            }}
          >
            <MenuItem value={BASE_SHOW}>
              {t('inspector.showEnding.baseShow')}
            </MenuItem>
            {times.map((time) => (
              <MenuItem key={time} value={String(time)}>
                {t('inspector.showEnding.abortAt', { time: formatter(time) })}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', pt: 1 }}>
          <Button
            size='small'
            onClick={() => dispatch(selectRTHPlanAtPlaybackPosition())}
          >
            {t('inspector.showEnding.abortAtPlayhead')}
          </Button>
        </Box>
      </AccordionDetails>
    </Accordion>
  );
}
