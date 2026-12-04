'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { verifyClamAV } = require('../scripts/clamav-smoke');

test('ClamAV smoke requires a real clean scan and EICAR signature detection', async () => {
  const scan = async buffer => {
    if (buffer.toString().startsWith('X5O!P%@AP')) throw Object.assign(new Error('Malware detected.'), { status: 422 });
    return { scanned: true, clean: true, engine: 'clamav' };
  };
  assert.deepEqual(await verifyClamAV(scan), {
    ok: true, engine: 'clamav', cleanSample: 'passed', eicarSignature: 'detected'
  });
});

test('ClamAV smoke fails if a scanner silently skips scanning', async () => {
  await assert.rejects(
    () => verifyClamAV(async () => ({ scanned: false, clean: true, engine: 'disabled-development-only' })),
    /real scanner/
  );
});

test('ClamAV smoke fails if the configured signature database misses EICAR', async () => {
  await assert.rejects(
    () => verifyClamAV(async () => ({ scanned: true, clean: true, engine: 'clamav' })),
    /did not detect/
  );
});
