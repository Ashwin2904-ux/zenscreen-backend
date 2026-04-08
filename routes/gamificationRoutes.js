const express = require('express');
const { getRewards } = require('../controllers/gamificationController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/profile', getRewards);

module.exports = router;
