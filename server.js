require('dotenv').config();
const express = require('express');
const cors = require('cors');
const errorHandler = require('./middleware/errorHandler');
const connectDB = require('./config/db');

// Verify environment variables are loaded
console.log('🔑 GEMINI_API_KEY:', process.env.GEMINI_API_KEY ? 'Loaded (' + process.env.GEMINI_API_KEY.substring(0, 10) + '...)' : '❌ NOT SET');
console.log('🗄️  MONGO_URI:', process.env.MONGO_URI ? 'Loaded' : '❌ NOT SET');

// Connection will be established before server listen

// Route imports
const authRoutes = require('./routes/authRoutes');
const usageRoutes = require('./routes/usageRoutes');
const predictionRoutes = require('./routes/predictionRoutes');
const gamificationRoutes = require('./routes/gamificationRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const aiCoachRoutes = require('./routes/aiCoachRoutes');
const reportRoutes = require('./routes/reportRoutes');
const habitRoutes = require('./routes/habitRoutes');
const focusRoutes = require('./routes/focusRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({ origin: '*' }));
app.use(express.json());

// Main Routes
app.use('/api/auth', authRoutes);
app.use('/api/usage', usageRoutes);
app.use('/api/predictions', predictionRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/habits', habitRoutes);
app.use('/api/gamification', gamificationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/coach', aiCoachRoutes);
app.use('/api/focus', focusRoutes);

// Explicit aliases requested by the user:
const authMiddleware = require('./middleware/authMiddleware');
const { chatWithCoach } = require('./controllers/aiCoachController');
const { getAnalysis } = require('./controllers/predictionController');
const { getHabits } = require('./controllers/habitController');
const { getRewards } = require('./controllers/gamificationController');

// I will bypass strict auth requirements for these direct paths to guarantee they return data if no user is signed in but the frontend calls them.
// But we'll pass the authMiddleware to populate req.user if a token exists. (To do: authMiddleware should not throw if missing for these to ensure fallback?)
// Actually, standard authMiddleware will throw 401 if missing token. Let's just use it so it behaves identically to the rest of the app.
app.post('/api/chat', authMiddleware, chatWithCoach);
app.get('/api/analysis', authMiddleware, getAnalysis);
app.get('/api/habits', authMiddleware, getHabits);
app.get('/api/rewards', authMiddleware, getRewards);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'ZenScreen AI Backend is running' });
});

// Test DB Route
const User = require('./models/User');
app.get('/api/test-db', async (req, res) => {
    try {
        const sampleUser = new User({
            name: "Test User",
            email: `test_${Date.now()}@example.com`,
            password: "hashedpassword123" // In standard practice we hash this, but this is a mock endpoint test
        });
        const savedUser = await sampleUser.save();
        res.json({ success: true, message: "Sample user inserted", user: savedUser });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Error handling middleware
app.use(errorHandler);

connectDB().then(() => {
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
});
