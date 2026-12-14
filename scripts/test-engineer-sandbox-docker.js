'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { validateJavaScriptInSandbox } = require('../server/engineer-sandbox');

async function main() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'botforge-real-sandbox-'));
  try {
    const valid = await validateJavaScriptInSandbox('const answer = 42;', { tempRoot: root });
    assert.equal(valid.ok, true);
    assert.equal(valid.network, 'disabled');
    assert.equal(valid.readOnlyWorkspace, true);
    assert.equal(valid.executed, false);

    await assert.rejects(
      () => validateJavaScriptInSandbox('const = ;', { tempRoot: root }),
      /failed isolated syntax validation/i
    );

    assert.deepEqual(await fs.readdir(root), [], 'sandbox workspaces must be removed after validation');
    process.stdout.write('Real Docker sandbox integration passed.\n');
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
}

main().catch((error) => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
