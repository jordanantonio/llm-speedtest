#!/usr/bin/env node
import { main } from './main.ts';

const controller = new AbortController();
process.once('SIGINT', () => controller.abort(new Error('Interrupted')));

process.exitCode = await main(process.argv.slice(2), {
  stdout: process.stdout,
  stderr: process.stderr,
  env: process.env,
  signal: controller.signal,
});
