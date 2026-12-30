const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { extractText } = require('../server/documents');

const SMOKE_PDF_BASE64 = 'JVBERi0xLjMKJeLjz9MKMSAwIG9iago8PAovUHJvZHVjZXIgKHB5cGRmKQo+PgplbmRvYmoKMiAwIG9iago8PAovVHlwZSAvUGFnZXMKL0NvdW50IDEKL0tpZHMgWyA0IDAgUiBdCj4+CmVuZG9iagozIDAgb2JqCjw8Ci9UeXBlIC9DYXRhbG9nCi9QYWdlcyAyIDAgUgo+PgplbmRvYmoKNCAwIG9iago8PAovVHlwZSAvUGFnZQovUmVzb3VyY2VzIDw8Ci9Gb250IDw8Ci9GMSA1IDAgUgo+Pgo+PgovTWVkaWFCb3ggWyAwLjAgMC4wIDMwMCAxNDQgXQovUGFyZW50IDIgMCBSCi9Db250ZW50cyA2IDAgUgo+PgplbmRvYmoKNSAwIG9iago8PAovVHlwZSAvRm9udAovU3VidHlwZSAvVHlwZTEKL0Jhc2VGb250IC9IZWx2ZXRpY2EKL0VuY29kaW5nIC9XaW5BbnNpRW5jb2RpbmcKPj4KZW5kb2JqCjYgMCBvYmoKPDwKL0xlbmd0aCA2OQo+PgpzdHJlYW0KQlQgL0YxIDE2IFRmIDMwIDkwIFRkIChCb3RGb3JnZSBpc29sYXRlZCBQREYgcGFyc2VyIHNtb2tlIHRlc3QpIFRqIEVUCmVuZHN0cmVhbQplbmRvYmoKeHJlZgowIDcKMDAwMDAwMDAwMCA2NTUzNSBmIAowMDAwMDAwMDE1IDAwMDAwIG4gCjAwMDAwMDAwNTQgMDAwMDAwIG4gCjAwMDAwMDAxMTMgMDAwMDAwIG4gCjAwMDAwMDAxNjIgMDAwMDAwIG4gCjAwMDAwMDAyOTQgMDAwMDAwIG4gCjAwMDAwMDAzOTEgMDAwMDAwIG4gCnRyYWlsZXIKPDwKL1NpemUgNwovUm9vdCAzIDAgUgovSW5mbyAxIDAgUgo+PgpzdGFydHhyZWYKNTEwCiUlRU9GCg==';

function buildSmokePdf() {
  return Buffer.from(SMOKE_PDF_BASE64, 'base64');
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
