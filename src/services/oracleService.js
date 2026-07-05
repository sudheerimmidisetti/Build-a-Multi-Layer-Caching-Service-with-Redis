import config from '../config/env.js';

let executionCount = 0;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchFromOracle(key) {
  await sleep(config.oracle.delay);
  executionCount++;

  // Deterministic data based on the key — same key always gives the same result
  return {
    key,
    value: `oracle_result_for_${key}`,
    timestamp: Date.now(),
    executionNumber: executionCount,
  };
}

export function getExecutionCount() {
  return executionCount;
}
