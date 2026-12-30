const http = require('node:http');
const crypto = require('node:crypto');
const path = require('node:path');
const { Worker } = require('node:worker_threads');

const MAX_PDF_BYTES = 5 * 1024 * 1024;
const MAX_PDF_PAGES = 100;
const MAX_EXTRACTED_CHARS = 1_000_000;
const MAX_CONCURRENT_PARSERS = 2;
const PARSE_TIMEOUT_MS = 8_000;
let activeParsers = 0;

function send(res, status, payload) {
  if (res.headersSent || res.destroyed) return;
  const body = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': body.length,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff'
  });
  res.end(body);
}

function authorized(req, secret) {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  const supplied = Buffer.from(header.slice(7));
  const expected = Buffer.from(secret);
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

function readPdf(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_PDF_BYTES) {
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });
    req.once('end', () => {
      if (size > MAX_PDF_BYTES) {
        reject(Object.assign(new Error('PDF exceeds the 5 MB limit.'), { status: 413 }));
        return;
      }
      resolve(Buffer.concat(chunks, size));
    });
    req.once('error', () => reject(Object.assign(new Error('PDF request was interrupted.'), { status: 400 })));
    req.once('aborted', () => reject(Object.assign(new Error('PDF request was interrupted.'), { status: 400 })));
  });
}

function parsePdf(buffer) {
  if (activeParsers >= MAX_CONCURRENT_PARSERS) {
    return Promise.reject(Object.assign(new Error('PDF parser is busy.'), { status: 503 }));
  }
  activeParsers += 1;

  return new Promise((resolve, reject) => {
    let worker;
    let settled = false;
    let timer;
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      activeParsers = Math.max(0, activeParsers - 1);
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(value);
    };

    try {
      worker = new Worker(path.join(__dirname, 'pdf-worker.js'), {
        workerData: buffer,
        resourceLimits: { maxOldGenerationSizeMb: 64, maxYoungGenerationSizeMb: 16, stackSizeMb: 4 }
      });
    } catch (_) {
      finish(Object.assign(new Error('PDF parser could not start.'), { status: 503 }));
      return;
    }

    timer = setTimeout(() => {
      worker.terminate().catch(() => {});
      finish(Object.assign(new Error('PDF parsing timed out.'), { status: 503 }));
    }, PARSE_TIMEOUT_MS);

    worker.once('message', result => {
      if (!result || result.ok !== true || typeof result.text !== 'string' || !Number.isInteger(result.pages)) {
        if (process.env.NODE_ENV === 'test' && result?.diagnostic) process.stderr.write('PDF worker diagnostic: ' + JSON.stringify(result.diagnostic) + String.fromCharCode(10));
        finish(Object.assign(new Error('PDF could not be parsed.'), { status: 422 }));
        return;
      }
      if (result.pages < 1 || result.pages > MAX_PDF_PAGES || result.text.length > MAX_EXTRACTED_CHARS) {
        finish(Object.assign(new Error('PDF exceeds the supported page or text limit.'), { status: 422 }));
        return;
      }
      finish(null, { pages: result.pages, text: result.text });
    });
    worker.once('error', () => finish(Object.assign(new Error('PDF parsing failed.'), { status: 422 })));
    worker.once('exit', code => {
      if (!settled) finish(Object.assign(new Error(code === 0 ? 'PDF could not be parsed.' : 'PDF parsing failed.'), { status: 422 }));
    });
  });
}

function createParserServer({ secret = process.env.PDF_PARSER_SHARED_SECRET } = {}) {
  if (typeof secret !== 'string' || secret.length < 32) {
    throw new Error('PDF_PARSER_SHARED_SECRET must contain at least 32 characters.');
  }

  const server = http.createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/healthz') return send(res, 200, { ok: true });
    if (req.method !== 'POST' || req.url !== '/parse') { req.resume(); return send(res, 404, { error: 'Not found.' }); }
    if (!authorized(req, secret)) { req.resume(); return send(res, 401, { error: 'Unauthorized.' }); }
    if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/pdf')) {
      req.resume();
      return send(res, 415, { error: 'Content type must be application/pdf.' });
    }
    const contentLength = Number(req.headers['content-length']);
    if (Number.isFinite(contentLength) && contentLength > MAX_PDF_BYTES) {
      req.resume();
      return send(res, 413, { error: 'PDF exceeds the 5 MB limit.' });
    }

    try {
      const buffer = await readPdf(req);
      if (buffer.length < 5 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
        return send(res, 422, { error: 'Invalid PDF signature.' });
      }
      const result = await parsePdf(buffer);
      send(res, 200, result);
    } catch (error) {
      send(res, Number.isInteger(error.status) ? error.status : 422, {
        error: error.status === 503 ? error.message : error.status === 413 ? error.message : 'PDF could not be parsed safely.'
      });
    }
  });

  server.requestTimeout = 10_000;
  server.headersTimeout = 5_000;
  server.keepAliveTimeout = 5_000;
  server.maxHeadersCount = 20;
  server.maxRequestsPerSocket = 100;
  server.maxConnections = 32;
  return server;
}

if (require.main === module) {
  const server = createParserServer();
  const port = Number(process.env.PDF_PARSER_PORT || 3001);
  server.listen(port, '0.0.0.0', () => process.stdout.write('Isolated PDF parser ready on port ' + port + '\\n'));
}

module.exports = { createParserServer, authorized, parsePdf, MAX_PDF_BYTES, MAX_PDF_PAGES, MAX_EXTRACTED_CHARS };
