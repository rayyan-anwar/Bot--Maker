const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { extractText, MAX_UPLOAD_BYTES } = require('../server/documents');

const FIXTURE_URL = 'https://raw.githubusercontent.com/dsoaress/pdf-parse/d7a41d5aaed1503bee2d7ea50bf89588d3b2d2cf/test/data/05-versions-space.pdf';

async function buildSmokePdf() {
  const response = await fetch(FIXTURE_URL, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error('Could not download the pinned PDF parser reference fixture.');
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 5 || buffer.length > MAX_UPLOAD_BYTES || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error('The pinned PDF parser reference fixture is invalid or outside the upload limit.');
  }
  return buffer;
}

async function main() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'botforge-pdf-smoke-'));
  const file = path.join(directory, 'isolated-parser-smoke.pdf');
  try {
    fs.writeFileSync(file, await buildSmokePdf());
    const text = await extractText(file, 'isolated-parser-smoke.pdf');
    if (typeof text !== 'string' || !text.trim()) {
      throw new Error('Isolated PDF parser did not return extracted text.');
    }
    process.stdout.write('Isolated PDF parser accepted its pinned reference fixture and extracted text.' + String.fromCharCode(10));
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

if (require.main === module) {
  main().catch(error => {
    process.stderr.write(error.message + String.fromCharCode(10));
    process.exitCode = 1;
  });
}

module.exports = { buildSmokePdf };
