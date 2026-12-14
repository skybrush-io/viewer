import * as autoUpdater from '@skybrush/electron-app-updater-integration/preload';
import { contextBridge, webUtils } from 'electron';
import { ipcRenderer as ipc } from 'electron-better-ipc';
import ElectronStore from 'electron-store';
import fs from 'node:fs/promises';
import createStorageEngine from 'redux-persist-electron-storage';

import { receiveActionsFromRenderer, setupIpc } from './ipc.mjs';

/**
 * Creates a Redux state store object that stores the Redux state in an
 * Electron store.
 *
 * @return  a Redux storage engine that can be used by redux-storage
 */
function createStateStore() {
  const electronStore = new ElectronStore({
    // I'm not sure how graceful redux-storage is when the store throws an
    // exception during startup, so let's prevent that for the time being
    clearInvalidConfig: true,
  });
  return createStorageEngine({ electronStore });
}

const updater = autoUpdater.initialize();

/**
 * The bridge functions between the main and the renderer processes.
 *
 * These are the only functions that the renderer processes may call to access
 * any functionality that requires Node.js -- they are not allowed to use
 * Node.js modules themselves.
 *
 * @type {import('../../window.ts').ElectronBridge}
 */
const bridge = {
  createStateStore,
  updater,

  isElectron: true,

  fileExists: (filename) =>
    fs
      .access(filename)
      .then(() => true)
      .catch(() => false),

  getPathForFile: (file) => webUtils.getPathForFile(file),

  provideActions: (actions) => {
    receiveActionsFromRenderer(actions);

    // Let the main process know that we are now ready to open show files
    void ipc.callMain('readyForFileOpening');
  },

  readFile: (filename) => fs.readFile(filename),

  selectLocalShowFileForOpening: (options) =>
    ipc.callMain('selectLocalShowFileForOpening', {
      lastFile: options?.lastFile,
    }),

  setAudioBuffer: (index, options) =>
    ipc.callMain('setAudioBuffer', { index, options }),

  setTitle: async ({ appName, representedFile }) => {
    await ipc.callMain('setTitle', { appName, representedFile });
  },
};

// Inject the bridge functions to the context of the renderer process.
contextBridge.exposeInMainWorld('bridge', bridge);

// Set up IPC channels that we are going to listen to
setupIpc();
