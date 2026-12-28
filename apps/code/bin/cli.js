#!/usr/bin/env node
// `npx @origin-corps/code` and `@origin-corps/code-cli`, see cli/server.js
import { main } from '../cli/server.js';

await main(process.argv.slice(2));
