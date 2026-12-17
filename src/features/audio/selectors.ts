import type { RootState } from '~/store';

/**
 * Selector that returns the audio start time in seconds.
 *
 * If there is no local audio, the start time is embedded in the show file and we use
 * that. If the user loaded a local audio file, we assume that it starts at 0 seconds.
 */
export const getCurrentAudioStartTime = (state: RootState): number =>
  state.audio.localAudio ? 0 : state.audio.startTime;

/**
 * Selector that returns the current audio URL.
 */
export const getCurrentAudioUrl = (state: RootState): string | undefined =>
  getLocalAudioUrl(state) ?? getEmbeddedAudioUrl(state);

/**
 * Selector that returns the URL of the audio embedded in the show file, even if the
 * user has overridden it with a local audio file.
 */
export const getEmbeddedAudioUrl = (state: RootState): string | undefined =>
  state.audio.url;

/**
 * Selector that returns the URL of the local override of the audio embedded in the
 * show file, or undefined if there is no override in effect.
 */
export const getLocalAudioUrl = (state: RootState): string | undefined =>
  state.audio.localAudio?.url;

/**
 * Selector that returns whether there is audio associated to the currently
 * loaded show.
 */
export const hasAudio = (state: RootState) =>
  getCurrentAudioUrl(state) !== undefined;

/**
 * Selector that returns whether there is audio embedded in the show file.
 */
export const hasEmbeddedAudio = (state: RootState) =>
  getEmbeddedAudioUrl(state) !== undefined;

/**
 * Selector that returns whether there is local audio associated to the currently
 * loaded show.
 */
export const hasLocalAudio = (state: RootState) =>
  getLocalAudioUrl(state) !== undefined;

/**
 * Selector that returns whether the audio subsystem is ready to play the
 * audio.
 */
export const isAudioReadyToPlay = (state: RootState) =>
  !hasAudio(state) || (!state.audio.loading && !state.audio.seeking);

/**
 * Selector that returns whether the audio playback is muted.
 */
export const isAudioMuted = (state: RootState): boolean => state.audio.muted;
