process.env.NODE_ENV = 'test';\nconst test = require('node:test');
const assert = require('node:assert/strict');
const { createParserServer, MAX_PDF_BYTES } = require('../server/pdf-parser-service');
const { buildSmokePdf } = require('../scripts/pdf-parser-smoke');

const secret = 'botforge-isolated-pdf-parser-test-secret-32';

async function withServer(fn) {
  const server = createParserServer({ secret });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  try {
    await fn('http://127.0.0.1:' + server.address().port);
  } finally {
    await new Promise(resolve => { server.close(resolve); server.closeAllConnections?.(); });
  }
}

test('isolated PDF parser refuses to start without a strong shared secret', () => {
  assert.throws(() => createParserServer({ secret: 'short' }), /at least 32 characters/);
});

test('isolated PDF parser health endpoint is available without exposing parser controls', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/healthz');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    assert.equal((await fetch(base + '/')).status, 404);
  });
});

test('isolated PDF parser rejects missing or incorrect authentication', async () => {
  await withServer(async base => {
    const pdf = buildSmokePdf();
    for (const authorization of [undefined, 'Bearer wrong-secret']) {
      const headers = { 'content-type': 'application/pdf' };
      if (authorization) headers.authorization = authorization;
      const response = await fetch(base + '/parse', { method: 'POST', headers, body: pdf });
      assert.equal(response.status, 401);
    }
  });
});

test('isolated PDF parser extracts text from an authenticated valid PDF', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/parse', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + secret, 'content-type': 'application/pdf' },
      body: buildSmokePdf()
    });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.pages, 1);
    assert.match(result.text, /BotForge isolated PDF parser smoke test/);
  });
});

test('isolated PDF parser rejects malformed, wrong-type and oversized uploads', async () => {
  await withServer(async base => {
    const auth = { authorization: 'Bearer ' + secret };
    const wrongType = await fetch(base + '/parse', {
      method: 'POST', headers: { ...auth, 'content-type': 'text/plain' }, body: 'not a PDF'
    });
    assert.equal(wrongType.status, 415);

    const malformed = await fetch(base + '/parse', {
      method: 'POST', headers: { ...auth, 'content-type': 'application/pdf' }, body: '%PDF-not-valid'
    });
    assert.equal(malformed.status, 422);

    const oversized = await fetch(base + '/parse', {
      method: 'POST',
      headers: { ...auth, 'content-type': 'application/pdf' },
      body: Buffer.alloc(MAX_PDF_BYTES + 1)
    });
    assert.equal(oversized.status, 413);
  });
});


test('production document parser client authenticates to the isolated service', async () => {
  const previousUrl = process.env.PDF_PARSER_URL;
  const previousSecret = process.env.PDF_PARSER_SHARED_SECRET;
  try {
    await withServer(async base => {
      process.env.PDF_PARSER_URL = base;
      process.env.PDF_PARSER_SHARED_SECRET = secret;
      const { parsePdfInIsolatedService } = require('../server/documents');
      const text = await parsePdfInIsolatedService(buildSmokePdf());
      assert.match(text, /BotForge isolated PDF parser smoke test/);
    });
  } finally {
    if (previousUrl === undefined) delete process.env.PDF_PARSER_URL;
    else process.env.PDF_PARSER_URL = previousUrl;
    if (previousSecret === undefined) delete process.env.PDF_PARSER_SHARED_SECRET;
    else process.env.PDF_PARSER_SHARED_SECRET = previousSecret;
  }
});


test('smoke PDF fixture is valid for the installed PDF parser', async () => {
  const parse = require('pdf-parse');
  const result = await parse(buildSmokePdf());
  assert.equal(result.numpages, 1);
  assert.match(result.text, /BotForge isolated PDF parser smoke test/);
});
