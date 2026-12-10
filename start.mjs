// Production entry file for Hostinger (panel → Entry file: start.mjs).
//
// Hostinger loads the entry file through its own wrapper, so isMainModule() in
// src/server.ts is false and the server never calls listen() ("App did not call
// listen() within 3 seconds"). src/server.ts also listens when pm_id is set, so
// set it here before loading the bundle. Angular CLI (ng serve / prerender)
// never loads this file, so it keeps importing server.ts without listening.
process.env['pm_id'] ??= 'hostinger';

import('./dist/personal-page/server/server.mjs').catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
