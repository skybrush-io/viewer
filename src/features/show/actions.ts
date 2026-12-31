import {
  loadCompiledShow,
  type AudioData,
  type ShowSpecification,
} from '@skybrush/show-format';

import { getElapsedSecondsGetter } from '~/features/playback/selectors';
import { getRecentFiles } from '~/features/ui/selectors';
import { addRecentFile } from '~/features/ui/slice';
import type { AppThunk } from '~/store';
import { getElectronBridge } from '~/window';

import { withProgressIndicator } from './async';
import { getRTHPlanTimes, getShowDataSource } from './selectors';
import { loadShowFromRequest, setRTHPlanTime } from './slice';

type AudioSpecWithUrl = Omit<AudioData, 'data'> & {
  data?: AudioData['data'];
  url: string;
};

const loadShowFromBufferInner = async (buffer: Buffer) => {
  const { setAudioBuffer } = getElectronBridge() ?? {};
  const showSpec = await loadCompiledShow(buffer, { assets: true });

  const audioSpec = showSpec?.media?.audio;
  const { data: audioData, mediaType, startTime } = audioSpec ?? {};

  // We can't use the audio directly; we need to save it to a file and then use a
  // URL pointing to that file
  if (audioData && audioSpec) {
    if (setAudioBuffer) {
      const url = await setAudioBuffer(0, {
        data: audioData,
        mediaType: mediaType ?? 'audio/mpeg',
        startTime: startTime ?? 0,
      });

      const audioSpecWithUrl = audioSpec as AudioSpecWithUrl;
      delete audioSpecWithUrl.data;

      // Attach the timestamp to the end of the URL to ensure that the
      // AudioController in the app gets a new URL even if it refers to the
      // same audio buffer (because the audio content is different)
      audioSpecWithUrl.url = url + '?ts=' + Date.now();
    } else {
      console.warn(
        'Embedded audio files are not supported in this environment'
      );
    }
  }

  // The terrain model stays in the show specification as binary data; the 3D
  // view creates a URL for it when it is shown
  const terrainData = showSpec?.environment?.terrain?.model.data;
  if (terrainData && !(terrainData instanceof Uint8Array)) {
    console.warn('Terrain model is not loaded as binary data');
  }

  return showSpec;
};

export const loadShowFromBuffer =
  (buffer: Buffer, options: { title?: string } = {}): AppThunk =>
  async (dispatch, getState) => {
    const { title } = options;
    const loadAction = await dispatch(
      withProgressIndicator(() => loadShowFromBufferInner(buffer))
    );
    const show: ShowSpecification = loadAction.payload as ShowSpecification;

    // A client that pushes a show under the same title as the current show is
    // most likely sending an updated version of it.
    const previousSource = getShowDataSource(getState());
    const keepLocalAudio =
      Boolean(title) &&
      previousSource.type === 'buffer' &&
      previousSource.title === title;

    dispatch(
      loadShowFromRequest({
        show,
        source: { type: 'buffer', title },
        keepLocalAudio,
      })
    );
  };

export const loadShowFromLocalFile =
  (filename: string, options: { keepLocalAudio?: boolean } = {}): AppThunk =>
  async (dispatch) => {
    const { readFile, setTitle } = getElectronBridge() ?? {};
    if (!readFile) {
      console.warn(
        'Loading shows from local files is not supported in this environment'
      );
      return;
    }

    const loadAction = await dispatch(
      withProgressIndicator(async () => {
        const buffer = await readFile(filename);
        const result = await loadShowFromBufferInner(buffer);
        if (setTitle) {
          await setTitle({ representedFile: filename });
        }
        return result;
      })
    );
    const show: ShowSpecification = loadAction.payload as ShowSpecification;
    dispatch(
      loadShowFromRequest({
        show,
        source: { type: 'file', filename },
        keepLocalAudio: options.keepLocalAudio,
      })
    );

    dispatch(addRecentFile(filename));
  };

export const loadShowFromObject =
  (show: ShowSpecification): AppThunk =>
  (dispatch) => {
    dispatch(loadShowFromRequest({ show, source: { type: 'object' } }));
  };

export const pickLocalFileAndLoadShow =
  (): AppThunk => async (dispatch, getState) => {
    const { readFile, selectLocalShowFileForOpening } =
      getElectronBridge() ?? {};

    if (selectLocalShowFileForOpening && readFile) {
      const [lastFile] = getRecentFiles(getState());
      const filename = await selectLocalShowFileForOpening({ lastFile });
      if (filename) {
        dispatch(loadShowFromLocalFile(filename));
      }
    }
  };

export const reloadShow = (): AppThunk => (dispatch, getState) => {
  const state = getState();
  const source = state.show.source;

  if (source.type === 'file') {
    dispatch(loadShowFromLocalFile(source.filename, { keepLocalAudio: true }));
    return;
  }

  // We cannot reload from this source, so we just return.
  console.warn(`Cannot reload show from source of type ${source.type}`);
};

/**
 * Selects the first collective RTH plan that is not earlier than the current
 * playback position. Selects the last RTH plan if the playback position is
 * after all of them.
 */
export const selectRTHPlanAtPlaybackPosition =
  (): AppThunk => (dispatch, getState) => {
    const state = getState();
    const times = getRTHPlanTimes(state);
    const position = getElapsedSecondsGetter(state)();
    const time = times.find((item) => item >= position) ?? times.at(-1);

    if (time !== undefined) {
      dispatch(setRTHPlanTime(time));
    }
  };
