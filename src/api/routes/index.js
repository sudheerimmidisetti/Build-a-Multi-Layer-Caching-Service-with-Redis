import { Router } from 'express';
import { getDataByKey, getStats } from '../controllers/dataController.js';

const router = Router();

router.get('/data/:key', getDataByKey);
router.get('/metrics', getStats);

export default router;
