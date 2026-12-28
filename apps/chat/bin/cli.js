#!/usr/bin/env node
// `npx @origin-corps/chat-glory` and `@origin-corps/chat-glory-cli`, see cli/server.js
import { main } from '../cli/server.js';

await main(process.argv.slice(2));
