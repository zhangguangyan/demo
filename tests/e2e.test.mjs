import { test } from 'node:test';
import { api, checks } from './checks.mjs';
checks(test, api(process.env.BASE_URL ?? 'http://127.0.0.1:8080', process.env.HTTP_HOST));
