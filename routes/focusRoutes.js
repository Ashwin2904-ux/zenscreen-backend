const express = require('express');
const { startSession, endSession, getStats } = require('../controllers/focusController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.post('/start', startSession);
router.post('/end', endSession);
router.get('/stats', getStats);

module.exports = router;
