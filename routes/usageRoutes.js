const express = require('express');
const { logSession, getDailyUsage, getWeeklyUsage, getMostUsedApps, getAddictionScore } = require('../controllers/usageController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.post('/log', logSession);
router.get('/daily', getDailyUsage);
router.get('/weekly', getWeeklyUsage);
router.get('/apps', getMostUsedApps);
router.get('/score', getAddictionScore);

module.exports = router;
