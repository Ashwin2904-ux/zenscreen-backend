const express = require('express');
const { getHabits } = require('../controllers/habitController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

// GET /api/habits/recommendations -> now serves from getHabits
router.get('/recommendations', getHabits);

module.exports = router;
