const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { extractText } = require('../server/documents');

function buildSmokePdf() {
  const message = 'BotForge isolated PDF parser smoke test';
  const stream = 'BT /F1 16 Tf 30 90 Td (' + message + ') Tj ET';
  const eol = String.fromCharCode(13, 10);
  const objects = [
    '1 0 obj' + eol + '<< /Type /Catalog /Pages 2 0 R >>' + eol + 'endobj' + eol,
    '2 0 obj' + eol + '<< /Type /Pages /Kids [3 0 R] /Count 1 >>' + eol + 'endobj' + eol,
    '3 0 obj' + eol + '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>' + eol + 'endobj' + eol,
    '4 0 obj' + eol + '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>' + eol + 'endobj' + eol,
    '5 0 obj' + eol + '<< /Length ' + Buffer.byteLength(stream) + ' >>' + eol + 'stream' + eol + stream + eol + 'endstream' + eol + 'endobj' + eol
  ];
  let pdf = '%PDF-1.4' + eol;
  const offsets = [0];
  for (const object of objects) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += object;
  }
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += 'xref' + eol + '0 6' + eol + '0000000000 65535 f  ' + eol;
  for (const offset of offsets.slice(1)) pdf += String(offset).padStart(10, '0') + ' 00000 n  ' + eol;
  pdf += 'trailer' + eol + '<< /Size 6 /Root 1 0 R >>' + eol + 'startxref' + eol + xrefOffset + eol + '%%EOF' + eol;
  return Buffer.from(pdf, 'ascii');
}

async function main() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'botforge-pdf-smoke-'));
  const file = path.join(directory, 'isolated-parser-smoke.pdf');
  try {
    fs.writeFileSync(file, buildSmokePdf());
    const text = await extractText(file, 'isolated-parser-smoke.pdf');
    if (!text.includes('BotForge isolated PDF parser smoke test')) {
      throw new Error('Isolated PDF parser did not return the expected text.');
    }
    process.stdout.write('Isolated PDF parser accepted a valid PDF and extracted its text.' + String.fromCharCode(10));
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
