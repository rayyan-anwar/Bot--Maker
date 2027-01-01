'use strict';

const DEFAULT_MAX_RUNTIME_MS = 15 * 60 * 1000;
const MIN_MAX_RUNTIME_MS = 60 * 1000;
const HARD_MAX_RUNTIME_MS = 60 * 60 * 1000;

function configuredMaxRuntimeMs(env = process.env) {
  const raw = env.AGENT_PLAN_MAX_RUNTIME_MS;
  if (raw === undefined || raw === '') return DEFAULT_MAX_RUNTIME_MS;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < MIN_MAX_RUNTIME_MS || value > HARD_MAX_RUNTIME_MS) {
    throw new RangeError('AGENT_PLAN_MAX_RUNTIME_MS must be an integer between 60000 and 3600000.');
  }
  return value;
}

function assertWithinRuntimeBudget(startedAt, maxRuntimeMs, now = Date.now()) {
  const started = Date.parse(startedAt);
  if (!Number.isFinite(started) || !Number.isSafeInteger(maxRuntimeMs) ||
      maxRuntimeMs < MIN_MAX_RUNTIME_MS || maxRuntimeMs > HARD_MAX_RUNTIME_MS ||
      !Number.isFinite(now)) {
    throw new TypeError('Invalid Agent Lab execution runtime budget.');
  }
  if (now >= started + maxRuntimeMs) {
    const error = new Error('Agent Lab plan exceeded its maximum execution time.');
    error.code = 'AGENT_PLAN_TIME_BUDGET_EXCEEDED';
    throw error;
  }
  return started + maxRuntimeMs;
}

module.exports = {
  DEFAULT_MAX_RUNTIME_MS,
  MIN_MAX_RUNTIME_MS,
  HARD_MAX_RUNTIME_MS,
  configuredMaxRuntimeMs,
  assertWithinRuntimeBudget,
};
