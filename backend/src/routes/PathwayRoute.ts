import express from 'express';

import { getPathway, getPathwaySteps } from '../controllers/PathwayController';

const router = express.Router();

router.get('/:pathwayId', getPathway);
router.get('/:pathwayId/steps', getPathwaySteps);

export default router;
