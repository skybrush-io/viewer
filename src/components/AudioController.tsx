/**
 * @file Component that controls the audio playback synchronized to the
 * visuals.
 */

import { useCallback, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { connect } from 'react-redux';

import { clearLocalAudio } from '~/features/audio/actions';
import {
  getCurrentAudioStartTime,
  getCurrentAudioUrl,
  hasLocalAudio,
  isAudioMuted,
} from '~/features/audio/selectors';
import {
  notifyAudioCanPlay,
  notifyAudioMetadataLoaded,
  notifyAudioSeeked,
  notifyAudioSeeking,
} from '~/features/audio/slice';
import {
  getElapsedSecondsGetter,
  isAdjustingPlaybackPosition,
  isPlayingInRealTime,
} from '~/features/playback/selectors';
import { getShowDuration } from '~/features/show/selectors';
import type { RootState } from '~/store';

type AudioControllerProps = {
  readonly duration: number;
  readonly elapsedSecondsGetter: () => number;
  readonly local: boolean;
  readonly muted: boolean;
  readonly onCanPlay: () => void;
  readonly onLoadedMetadata: () => void;
  readonly onRemoveLocalAudio: () => void;
  readonly onSeeked: () => void;
  readonly onSeeking: () => void;
  readonly playing: boolean;
  readonly startTime: number;
  readonly url?: string;
};

/**
 * Hardcoded delay between the audio and the visuals, measured in the browser
 * experimentally. I don't know why it is needed or whether it varies from machine
 * to machine. No one seemed to complain so far so I assume it's machine-independent.
 *
 * If anyone knows a way to measure this exactly and query it directly from the browser,
 * please let me know.
 */
const LATENCY_COMPENSATION_SEC = 0.15;

const AudioController = ({
  duration,
  elapsedSecondsGetter,
  local,
  muted,
  onCanPlay,
  onLoadedMetadata,
  onRemoveLocalAudio,
  onSeeked,
  onSeeking,
  playing,
  startTime,
  url,
}: AudioControllerProps) => {
  const { t } = useTranslation();

  const audioRef = useRef<HTMLAudioElement>(null);
  const onError = useCallback(() => {
    if (local) {
      toast.error(t('audio.error'));
      onRemoveLocalAudio();
      return;
    } else {
      toast.error(t('audio.playbackError'));

      const error = audioRef?.current?.error;
      if (error) {
        // eslint-disable-next-line @typescript-eslint/no-base-to-string
        console.error(`Error ${error.code}: ${error.message ?? String(error)}`);
      }
    }
  }, [audioRef, local, onRemoveLocalAudio, t]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !playing) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    const sync = () => {
      const elapsed = elapsedSecondsGetter();
      const position = elapsed - startTime;
      if (position < 0) {
        timer = setTimeout(sync, Math.min(5000, -position * 1000));
        return;
      }

      // Apply browser latency compensation to the audio source
      const compensatedPosition = position + LATENCY_COMPENSATION_SEC;
      if (local) {
        // Never restart a short track after seeking past its end.
        if (elapsed >= duration || compensatedPosition >= audio.duration) {
          return;
        }

        timer = setTimeout(
          () => {
            cancelled = true;
            audio.pause();
          },
          (duration - elapsed) * 1000
        );
      }

      audio.currentTime = compensatedPosition;
      audio.play().catch((error: unknown) => {
        // Only an unsupported source means a bad file. Do not discard the audio
        // override for other rejections
        const unsupported =
          error instanceof DOMException && error.name === 'NotSupportedError';
        if (local && unsupported && !cancelled && !audio.error) {
          onError();
        }
      });
    };

    if (local && audio.readyState < HTMLMediaElement.HAVE_METADATA) {
      audio.addEventListener('loadedmetadata', sync, { once: true });
    } else {
      sync();
    }

    return () => {
      cancelled = true;
      clearTimeout(timer);
      audio.removeEventListener('loadedmetadata', sync);
      audio.pause();
    };
  }, [duration, elapsedSecondsGetter, local, onError, playing, startTime, url]);

  return url ? (
    <audio
      key={url}
      ref={audioRef}
      muted={muted}
      preload='auto'
      src={url}
      onCanPlay={onCanPlay}
      onError={onError}
      onLoadedMetadata={onLoadedMetadata}
      onSeeking={onSeeking}
      onSeeked={onSeeked}
    />
  ) : null;
};

export default connect(
  // mapStateToProps
  (state: RootState) => ({
    duration: getShowDuration(state),
    local: hasLocalAudio(state),
    muted: isAudioMuted(state),
    url: getCurrentAudioUrl(state),
    elapsedSecondsGetter: getElapsedSecondsGetter(state),
    playing: isPlayingInRealTime(state) && !isAdjustingPlaybackPosition(state),
    startTime: getCurrentAudioStartTime(state),
  }),
  // mapDispatchToProps
  {
    onCanPlay: notifyAudioCanPlay,
    onRemoveLocalAudio: clearLocalAudio,
    onLoadedMetadata: notifyAudioMetadataLoaded,
    onSeeking: notifyAudioSeeking,
    onSeeked: notifyAudioSeeked,
  }
)(AudioController);
