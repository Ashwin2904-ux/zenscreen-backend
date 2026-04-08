const express = require('express');
const { chatWithCoach } = require('../controllers/aiCoachController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.post('/chat', chatWithCoach);

module.exports = router;
