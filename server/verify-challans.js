import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:5000';

const testCases = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'seed-data/challan_verification_tests.json'), 'utf8')
);

function mapResponseToExpectedCode(body) {
  if (body.genuine === true && body.status === 'paid') return 'GENUINE_PAID';
  if (body.genuine === true && body.status === 'unpaid') return 'UNPAID';
  if (body.genuine === false && body.status === 'rejected') return 'REJECTED';
  if (body.genuine === false && body.status === 'not_found') return 'NOT_FOUND';
  if (body.genuine === false && body.status === 'invalid') return 'INVALID_CODE';
  return `UNKNOWN(${JSON.stringify(body)})`;
}

async function main() {
  console.log('\n=== Challan Verification Tests (GET /api/fees/verify) ===');
  let passed = 0;

  for (const tc of testCases) {
    const res = await fetch(
      `${BASE_URL}/api/fees/verify/${encodeURIComponent(tc.challanNumber)}?code=${encodeURIComponent(tc.verificationCode)}`
    );
    const body = await res.json();
    const actual = res.status === 200 ? mapResponseToExpectedCode(body) : `HTTP_${res.status}`;
    const ok = actual === tc.expectedResult;
    if (ok) passed++;

    console.log(
      `${ok ? 'PASS' : 'FAIL'} | ${tc.challanNumber} | expected=${tc.expectedResult} | actual=${actual} | raw=${JSON.stringify(body)}`
    );
  }

  console.log(`Summary: ${passed} / ${testCases.length} passed`);
  if (passed !== testCases.length) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Challan verification script failed:', err);
  process.exit(1);
});
