import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import MusicNote from '@mui/icons-material/MusicNote';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { Tooltip } from '@skybrush/mui-components';

import { useAppDispatch, useAppSelector } from '~/hooks/store';
import { setLocalAudio } from './slice';
import { clearLocalAudio } from './actions';

const MusicButton = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const music = useAppSelector((state) => state.audio.localAudio);
  const hasOriginal = useAppSelector((state) => Boolean(state.audio.url));
  const inputRef = useRef<HTMLInputElement>(null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const label = music?.name ?? t('music.add');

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
          color={music ? 'primary' : 'inherit'}
          onClick={(event) => {
            if (music) {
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
        <MenuItem onClick={pickFile}>{t('music.replace')}</MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            dispatch(clearLocalAudio());
          }}
        >
          {hasOriginal ? t('music.restore') : t('music.remove')}
        </MenuItem>
      </Menu>
    </>
  );
};

export default MusicButton;
