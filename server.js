/* Startup file for hosts that load the app with require() (Hostinger / LiteSpeed lsnode, Passenger).
   This file is CommonJS, so it loads on every Node version; the backend itself is an ES module and
   is loaded with dynamic import(), which (unlike require) works for ES modules on all Node versions.

   If the backend cannot start (e.g. a missing environment variable), the reason goes to the log
   (stderr.log on Hostinger) and visitors get a plain 503 page instead of a blank LiteSpeed 500. */
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const entry = pathToFileURL(path.join(__dirname, 'backend', 'src', 'server.js')).href;

import(entry).catch((err) => {
  console.error('\n✖ Toopshine could not start:\n' + (err && err.stack ? err.stack : err) + '\n');
  const port = process.env.PORT ? (/^\d+$/.test(process.env.PORT) ? Number(process.env.PORT) : process.env.PORT) : 5000;
  http
    .createServer((_req, res) => {
      res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': '120' });
      res.end('<!doctype html><meta charset="utf-8"><title>Toopshine</title><body style="font-family:sans-serif;text-align:center;padding:4rem 1rem"><h1>We’ll be right back</h1><p>The store is temporarily unavailable. Please try again in a few minutes.</p></body>');
    })
    .listen(port);
});
