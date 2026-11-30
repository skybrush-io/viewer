import http from 'node:http';

import express from 'express';
import { SSDP } from '@skybrush/ssdp-lite';

import apiV1 from './api-v1.mjs';

/**
 * The HTTP API and SSDP discovery are meant for clients on the same machine
 * only (e.g., Skybrush Studio for Blender), so the HTTP server listens on the
 * loopback interface only.
 */
const LOOPBACK_ADDRESS = '127.0.0.1';

const nop = () => undefined;

/**
 * Starts the SSDP server that lets clients on the same machine discover the
 * HTTP API. In stealth mode the server answers searches from this machine
 * only and does not announce itself on the network.
 *
 * @param {number} port  the port on which our own HTTP server is listening
 * @param {import('electron-log').Logger} [log] - optional logger
 */
const setupSSDPDiscovery = async (port, log) => {
  const UPNP_DEVICE_ID = `urn:collmot-com:device:skybrush-viewer:1`;
  const UPNP_SERVICE_ID = `urn:collmot-com:service:skyc-validator:1`;

  const server = new SSDP({
    mode: 'stealth',
    location: `http://${LOOPBACK_ADDRESS}:${port}`,
    logger: {
      trace: nop,
      debug: nop,
      info: nop,
      warn: log ? log.warn.bind(log) : console.warn,
      error: log ? log.error.bind(log) : console.error,
    },
  });

  server.addUSN(UPNP_DEVICE_ID);
  server.addUSN(UPNP_SERVICE_ID);

  try {
    await server.server();
  } catch (err) {
    server.stop();
    (log ?? console).warn('SSDP discovery is disabled:', err);
  }
};

/**
 * Starts listening with the given HTTP server on the loopback interface.
 *
 * @param {http.Server} server
 * @param {number} port
 * @returns {Promise<number>} the port that the server listens on
 */
const listenOnLoopback = (server, port) =>
  new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen({ port, host: LOOPBACK_ADDRESS }, () => {
      server.off('error', reject);
      const address = /** @type {import('node:net').AddressInfo} */ (
        server.address()
      );
      resolve(address.port);
    });
  });

/**
 *
 * @param {Object} cmdArgs - command line arguments
 * @param {number} [cmdArgs.port=0] - the port on which the HTTP server will listen; if 0, a random available port will be used
 * @param {Object} options - options for setting up the HTTP server
 * @param {import('electron-log').Logger} [options.log] - optional logger for logging errors and info messages
 * @returns {Promise<void>} - a promise that resolves when the HTTP server is set up
 */
export const setupHttpServer = async (cmdArgs = {}, options = {}) => {
  const { port = 0 } = cmdArgs;
  const { log } = options;
  const app = express();
  const server = http.createServer(app);

  /** @type {number} */
  let resolvedPort;
  try {
    resolvedPort = await listenOnLoopback(server, port);
  } catch (err) {
    (log ?? console).error(
      'Cannot start the HTTP server; the Blender integration is disabled:',
      err
    );
    return;
  }

  await setupSSDPDiscovery(resolvedPort, log);

  app.set('port', resolvedPort);

  app.use(
    express.raw({ type: 'application/skybrush-compiled', limit: '128mb' })
  );

  app.use('/api/v1', apiV1);

  /* eslint-disable @typescript-eslint/no-unsafe-call */
  /* eslint-disable @typescript-eslint/no-unsafe-return */
  app.use((error, _req, res, next) => {
    if (log) {
      log.error(error);
    }

    if (res.headersSent) {
      return next(error);
    }

    res.status(500);
    res.json({ error: String(error) || 'Unexpected error' });
  });
  /* eslint-enable @typescript-eslint/no-unsafe-return */
  /* eslint-enable @typescript-eslint/no-unsafe-call */

  if (log) {
    log.info(`Skybrush Viewer HTTP server listening on port ${resolvedPort}`);
  }
};

export default setupHttpServer;
