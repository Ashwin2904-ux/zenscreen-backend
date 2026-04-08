const { getChatResponse } = require('../services/geminiService');
const UsageLog = require('../models/UsageLog');
const Prediction = require('../models/Prediction');

// Timeout wrapper to prevent hanging Gemini calls
const withTimeout = (promise, ms = 10000) => {
    let timer;
    return Promise.race([
        promise,
        new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('Request timed out')), ms);
        })
    ]).finally(() => clearTimeout(timer));
};

const chatWithCoach = async (req, res) => {
    try {
        const userId = req.user?.id;
        const { message, history } = req.body || {};

        if (!message || !message.trim()) {
            return res.status(400).json({ response: "Please enter a message to get started! 😊" });
        }

        // 1. Gather User Context (non-blocking — fallback to defaults if DB query fails)
        let usageData = { daily_screen_time: 0, social_media_usage: 0 };
        let addictionLevel = "Unknown";

        try {
            const startOfDay = new Date();
            startOfDay.setHours(0, 0, 0, 0);

            const dailyStats = await UsageLog.aggregate([
                { $match: { user_id: userId, timestamp: { $gte: startOfDay } } },
                { $group: {
                    _id: null,
                    daily_screen_time: { $sum: "$usage_time" },
                    social_media_usage: { $sum: { $cond: [{ $eq: ["$category", "social_media"] }, "$usage_time", 0] } }
                }}
            ]);
            if (dailyStats[0]) usageData = dailyStats[0];

            const latestPrediction = await Prediction.findOne({ user_id: userId }).sort({ created_at: -1 });
            if (latestPrediction) addictionLevel = latestPrediction.addiction_level;
        } catch (dbErr) {
            console.warn("⚠️ Could not fetch user context:", dbErr.message);
        }

        // 2. Get AI Response from Gemini Service with timeout
        const contextData = {
            daily_screen_time: usageData.daily_screen_time,
            social_media_usage: usageData.social_media_usage,
            addiction_level: addictionLevel
        };

        const aiResponseText = await withTimeout(
            getChatResponse(message, contextData, history || []),
            15000
        );

        // 3. Return response to frontend
        return res.status(200).json({
            response: aiResponseText || "I'm here to help! Could you rephrase your question? 🤔"
        });

    } catch (err) {
        console.error("❌ AI Coach Error:", err.message);
        // Even if timeout occurs, return a helpful response
        return res.status(200).json({
            response: "Hey! I'm your wellness coach 🌱 I can help with screen time management, focus tips, and building healthier digital habits. What would you like to work on?"
        });
    }
};

module.exports = { chatWithCoach };
