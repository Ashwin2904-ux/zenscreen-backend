const Prediction = require('../models/Prediction');
const UsageLog = require('../models/UsageLog');
const { getChatResponse } = require('../services/geminiService');

const getAnalysis = async (req, res, next) => {
    try {
        const userId = req.user?.id; // Mock or real depending on auth tests

        // Gather usage stats
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
        
        const currentUsageStats = userId ? await UsageLog.aggregate([
            { $match: { user_id: userId, timestamp: { $gte: twentyFourHoursAgo } } },
            { $group: {
                _id: null,
                daily_screen_time: { $sum: "$usage_time" },
            }}
        ]) : [];

        const previousUsageStats = userId ? await UsageLog.aggregate([
            { $match: { user_id: userId, timestamp: { $gte: fortyEightHoursAgo, $lt: twentyFourHoursAgo } } },
            { $group: {
                _id: null,
                daily_screen_time: { $sum: "$usage_time" },
            }}
        ]) : [];

        // App grouping
        const apps = userId ? await UsageLog.aggregate([
            { $match: { user_id: userId, timestamp: { $gte: twentyFourHoursAgo } } },
            { $group: { _id: "$app_name", total: { $sum: "$usage_time" } } },
            { $sort: { total: -1 } },
            { $limit: 1 }
        ]) : [];

        const screenTime = currentUsageStats[0]?.daily_screen_time || 0;
        const previousScreenTime = previousUsageStats[0]?.daily_screen_time || 0;
        const mostUsedApp = apps[0]?._id || "None";
        
        // Native addiction score heuristic based on continuous function
        let addictionScore = Math.min(100, Math.round((screenTime / 300) * 100)); // Cap around 5 hours
        let trend = "stable";
        
        if (screenTime > previousScreenTime * 1.1) {
            trend = "increasing";
        } else if (screenTime < previousScreenTime * 0.9) {
            trend = "decreasing";
        }

        // Return structured data exactly as requested
        res.status(200).json({
            screenTime,
            addictionScore,
            trend,
            mostUsedApp
        });

    } catch (err) {
        console.error("AI Analysis Error:", err);
        res.status(500).json({ error: "Failed to load AI analysis" });
    }
};

module.exports = { getAnalysis };
