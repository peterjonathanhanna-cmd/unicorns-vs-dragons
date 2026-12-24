// Entry point of the HOSTED build only (scripts/build-publish.mjs bundles it).
// The local copy starts from main.js and never loads this file or the Genex libraries.
//
// 1. initEmbed() first: it gives every player an identity (guest or account).
// 2. Register the Genex relay so the "Play online" button works.
// 3. Start the very same game the local copy runs.
import { initEmbed } from '@genex-ai/embed-sdk';
import { GENEX } from './genex.config';
import { makeNet } from './online-net.js';

initEmbed({
  slug: GENEX.slug,
  apiUrl: GENEX.apiUrl,
  dashboardOrigins: GENEX.dashboardOrigins,
});
globalThis.__uvdNet = makeNet(GENEX);

await import('./main.js');
