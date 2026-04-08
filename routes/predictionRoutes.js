const express = require('express');
const { getAnalysis } = require('../controllers/predictionController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

// GET /api/predictions/predict -> now serves analysis data
router.get('/predict', getAnalysis);

// POST fallback so old frontend calls don't crash the server
router.post('/predict', getAnalysis);

// GET /api/predictions/latest -> reuse same analysis endpoint
router.get('/latest', getAnalysis);

module.exports = router;
