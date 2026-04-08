const express = require('express');
const { getWeeklyReport } = require('../controllers/reportController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/weekly', getWeeklyReport);

module.exports = router;
