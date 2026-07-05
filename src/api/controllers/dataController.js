import * as dataService from '../../services/dataService.js';
import { getMetrics } from '../../cache/metrics.js';

export async function getDataByKey(req, res) {
  const { key } = req.params;

  if (!key || key.trim() === '') {
    return res.status(400).json({ error: 'key parameter is required' });
  }

  const bypassCache = req.query.bypass_cache === 'true';

  try {
    const result = await dataService.getData(key, bypassCache);
    return res.json({ source: result.source, data: result.data });
  } catch (err) {
    console.error(`[dataController] error for key "${key}":`, err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

export async function getStats(req, res) {
  try {
    const metrics = getMetrics();
    return res.json(metrics);
  } catch (err) {
    console.error('[dataController] metrics error:', err.message);
    return res.status(500).json({ error: 'Failed to retrieve metrics' });
  }
}
