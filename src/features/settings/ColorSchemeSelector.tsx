import { useTranslation } from 'react-i18next';

import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';

import { useAppDispatch, useAppSelector } from '~/hooks/store';
import { setColorScheme } from './actions';
import { getColorScheme } from './selectors';
import { isValidColorScheme } from './types';

/**
 * Component for selecting the color scheme of the drones in the 3D view.
 */
const ColorSchemeSelector = () => {
  const dispatch = useAppDispatch();
  const colorScheme = useAppSelector(getColorScheme);
  const { t } = useTranslation();
  return (
    <FormControl fullWidth variant='filled'>
      <InputLabel id='sidebar-color-scheme-label'>
        {t('settings.colorScheme.label')}
      </InputLabel>
      <Select
        labelId='sidebar-color-scheme-label'
        id='sidebar-color-scheme'
        value={colorScheme}
        onChange={(event) => {
          const value = event.target.value;
          if (isValidColorScheme(value)) {
            dispatch(setColorScheme(value));
          }
        }}
      >
        <MenuItem value='lights'>{t('settings.colorScheme.lights')}</MenuItem>
        <MenuItem value='white'>{t('settings.colorScheme.white')}</MenuItem>
        <MenuItem value='safety'>{t('settings.colorScheme.safety')}</MenuItem>
      </Select>
    </FormControl>
  );
};

export default ColorSchemeSelector;
