import { useEffect } from 'react';

import { useAppSelector } from '~/hooks/store';

import { getLocalAudioUrl } from './selectors';

/**
 * Revokes the blob URL of the local audio track once the track is replaced or
 * removed.
 *
 * Call this from a component that stays mounted in every UI mode. The track
 * outlives the player view, which unmounts in validation mode.
 */
export const useLocalAudioUrlRevocation = () => {
  const url = useAppSelector(getLocalAudioUrl);
  useEffect(() => {
    if (url) {
      return () => URL.revokeObjectURL(url);
    }
  }, [url]);
};
