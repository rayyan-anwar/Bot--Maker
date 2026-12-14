'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('production authentication endpoints enforce the shared IP rate limit', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'botforge-auth-rate-limit-'));
  const keys = ['NODE_ENV', 'JWT_SECRET', 'BOTFORGE_ADMIN_EMAIL', 'BOTFORGE_DATA_FILE', 'DATABASE_URL'];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

  process.env.NODE_ENV = 'production';
  process.env.JWT_SECRET = 'production-auth-rate-limit-test-secret-at-least-32-characters';
  process.env.BOTFORGE_ADMIN_EMAIL = 'owner@example.test';
  process.env.BOTFORGE_DATA_FILE = path.join(dir, 'db.json');
  delete process.env.DATABASE_URL;

  let shutdown;
  try {
    ({ shutdown } = require('../server/index'));
    const { start } = require('../server/index');
    const server = await start(0, '127.0.0.1');
    const base = 'http://127.0.0.1:' + server.address().port;
    const origin = 'https://127.0.0.1:' + server.address().port;

    t.after(async () => {
      try {
        await shutdown();
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
        for (const key of keys) {
          if (previous[key] === undefined) delete process.env[key];
          else process.env[key] = previous[key];
        }
      }
    });

    async function loginAttempt() {
      return fetch(base + '/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin },
        body: JSON.stringify({ email: 'not-owner@example.test', password: 'incorrect-password' })
      });
    }

    for (let attempt = 0; attempt < 12; attempt++) {
      const response = await loginAttempt();
      assert.equal(response.status, 401, 'attempt ' + (attempt + 1) + ' should reach authentication');
    }

    const limited = await loginAttempt();
    assert.equal(limited.status, 429, 'the next authentication attempt must be rate-limited');
    assert.match((await limited.json()).error, /too many authentication attempts/i);
  } catch (error) {
    fs.rmSync(dir, { recursive: true, force: true });
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
    throw error;
  }
});
