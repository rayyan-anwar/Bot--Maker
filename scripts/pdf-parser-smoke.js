const fs = require('node:fs');
const path = require('node:path');
const { extractText } = require('../server/documents');

function buildSmokePdf() {
  const packageRoot = path.dirname(require.resolve('pdf-parse'));
  const fixture = path.join(packageRoot, 'test', 'data', '05-versions-space.pdf');
  if (!fs.existsSync(fixture)) {
    throw new Error('The installed PDF parser test fixture is unavailable.');
  }
  return fs.readFileSync(fixture);
}

async function main() {
  const directory = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'botforge-pdf-smoke-'));
  const file = path.join(directory, 'isolated-parser-smoke.pdf');
  try {
    fs.writeFileSync(file, buildSmokePdf());
    const text = await extractText(file, 'isolated-parser-smoke.pdf');
    if (typeof text !== 'string' || !text.trim()) {
      throw new Error('Isolated PDF parser did not return extracted text.');
    }
    process.stdout.write('Isolated PDF parser accepted its reference PDF fixture and extracted text.' + String.fromCharCode(10));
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
