'use strict';

const { scanBuffer } = require('../server/malware-scan');
const EICAR_TEST_SIGNATURE = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

async function verifyClamAV(scan = scanBuffer) {
  const clean = await scan(Buffer.from('BotForge ClamAV readiness check: harmless text.'));
  if (!clean || clean.scanned !== true || clean.clean !== true || clean.engine !== 'clamav') {
    throw new Error('ClamAV did not confirm a clean sample using the real scanner.');
  }

  let detected = false;
  try {
    await scan(Buffer.from(EICAR_TEST_SIGNATURE));
  } catch (error) {
    if (error.status !== 422) throw new Error('ClamAV signature check failed before detection could be confirmed.');
    detected = true;
  }
  if (!detected) throw new Error('ClamAV did not detect the standard EICAR test signature.');

  return { ok: true, engine: 'clamav', cleanSample: 'passed', eicarSignature: 'detected' };
}

if (require.main === module) {
  if (!String(process.env.CLAMAV_HOST || '').trim()) {
    console.error('Set CLAMAV_HOST to the private ClamAV daemon before running this check.');
    process.exit(2);
  }
  process.env.MALWARE_SCAN_REQUIRED = 'true';
  verifyClamAV().then(result => {
    console.log(JSON.stringify(result));
  }).catch(error => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = { verifyClamAV };
