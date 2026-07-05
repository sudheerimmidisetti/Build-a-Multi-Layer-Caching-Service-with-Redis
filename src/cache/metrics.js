const counters = {
  l1Hits: 0,
  l2Hits: 0,
  cacheMisses: 0,
  stampedesPrevented: 0,
  l1Evictions: 0,
};

export function hitL1() {
  counters.l1Hits++;
}

export function hitL2() {
  counters.l2Hits++;
}

export function miss() {
  counters.cacheMisses++;
}

export function preventStampede() {
  counters.stampedesPrevented++;
}

export function recordEviction() {
  counters.l1Evictions++;
}

export function getMetrics() {
  return {
    l1_hits: counters.l1Hits,
    l2_hits: counters.l2Hits,
    cache_misses: counters.cacheMisses,
    stampedes_prevented: counters.stampedesPrevented,
    l1_evictions: counters.l1Evictions,
  };
}
