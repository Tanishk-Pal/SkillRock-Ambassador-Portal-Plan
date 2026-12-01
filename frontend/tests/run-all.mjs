// frontend/tests/run-all.mjs
// Single entry point runner for E2E responsive & R1/R2 feature test suites

import { runE2eTests } from './e2e-responsive.test.mjs';
import { runR1R2FeatureTests } from './r1-r2-features.test.mjs';

console.log('Starting SkillRock Ambassador Portal E2E Test Runner...');
const startTime = Date.now();

async function main() {
  const responsiveSummary = await runE2eTests();
  const featureSummary = await runR1R2FeatureTests();

  const total = responsiveSummary.total + featureSummary.total;
  const passed = responsiveSummary.passed + featureSummary.passed;
  const failed = responsiveSummary.failed + featureSummary.failed;
  const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(2);

  console.log(`Combined E2E Test Run Completed in ${elapsedSec}s with ${passed}/${total} tests passing.`);
  if (failed > 0) {
    console.error(`FAILED: ${failed} test(s) failed.`);
    process.exit(1);
  } else {
    console.log('SUCCESS: All tests passed!');
    process.exit(0);
  }
}

main().catch((err) => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
