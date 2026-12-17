import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import MusicNote from '@mui/icons-material/MusicNote';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { Tooltip } from '@skybrush/mui-components';

import { useAppDispatch, useAppSelector } from '~/hooks/store';
import { clearLocalAudio } from './actions';
import { hasEmbeddedAudio } from './selectors';
import { setLocalAudio } from './slice';

const MusicButton = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const localAudio = useAppSelector((state) => state.audio.localAudio);
  const hasOriginal = useAppSelector(hasEmbeddedAudio);
  const inputRef = useRef<HTMLInputElement>(null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const label = localAudio?.name ?? t('audio.add');

  const pickFile = () => {
    setAnchor(null);
    inputRef.current?.click();
  };

  return (
    <>
      <input
        ref={inputRef}
        hidden
        type='file'
        accept='audio/*'
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) {
            dispatch(
              setLocalAudio({ name: file.name, url: URL.createObjectURL(file) })
            );
          }
        }}
      />
      <Tooltip content={label}>
        <IconButton
          aria-label={label}
          color={localAudio ? 'primary' : 'inherit'}
          onClick={(event) => {
            if (localAudio) {
              setAnchor(event.currentTarget);
            } else {
              pickFile();
            }
          }}
        >
          <MusicNote />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
      >
        <MenuItem onClick={pickFile}>{t('audio.replace')}</MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            dispatch(clearLocalAudio());
          }}
        >
          {hasOriginal ? t('audio.restore') : t('audio.remove')}
        </MenuItem>
      </Menu>
    </>
  );
};

export default MusicButton;
