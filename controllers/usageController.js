const UsageLog = require('../models/UsageLog');
const { createNotification } = require('./notificationController');

const logSession = async (req, res, next) => {
    try {
        const { appName, category, usageTime, unlockCount, isNightUsage } = req.body;
        const userId = req.user.id;

        const log = new UsageLog({
            user_id: userId,
            app_name: appName,
            category: category || 'other',
            usage_time: usageTime,
            unlock_count: unlockCount || 0,
            is_night_usage: isNightUsage || false
        });
        
        await log.save();
        
        // --- Smart Notifications Triggers ---
        
        // 1. Late-night social media scrolling
        if (isNightUsage && category === 'social_media' && usageTime >= 15) {
             await createNotification(userId, `You're scrolling social media late at night. Time to wind down and rest.`, 'warning');
        }

        // 2. Check daily screen time and social media
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);

        const dailyStats = await UsageLog.aggregate([
            { $match: { user_id: userId, timestamp: { $gte: startOfDay } } },
            { $group: {
                _id: null,
                total_screen_time: { $sum: "$usage_time" },
                social_media_time: {
                    $sum: { $cond: [ { $eq: ["$category", "social_media"] }, "$usage_time", 0 ] }
                }
            }}
        ]);

        const stats = dailyStats[0] || { total_screen_time: 0, social_media_time: 0 };

        // Alert if total screen time crosses thresholds (e.g. just crossed 180 min)
        if (stats.total_screen_time >= 180 && (stats.total_screen_time - usageTime) < 180) {
            await createNotification(userId, `You've exceeded 3 hours of screen time today. Consider a break.`, 'warning');
        }

        // Alert for heavy social media
        if (stats.social_media_time >= 120 && (stats.social_media_time - usageTime) < 120) {
            await createNotification(userId, `You've spent 2 hours on social media today. Consider a break.`, 'warning');
        }

        res.status(201).json(log);
    } catch (err) {
        next(err);
    }
};

const getDailyUsage = async (req, res, next) => {
     try {
         const userId = req.user.id;
         
         // Aggregate daily stats
         const startOfDay = new Date();
         startOfDay.setHours(0, 0, 0, 0);

         const usageStats = await UsageLog.aggregate([
             { $match: { user_id: userId, timestamp: { $gte: startOfDay } } },
             { $group: {
                 _id: null,
                 total_screen_time: { $sum: "$usage_time" },
                 total_unlocks: { $sum: "$unlock_count" },
                 night_usage_time: { 
                     $sum: { $cond: [ "$is_night_usage", "$usage_time", 0 ] } 
                 },
                 social_media_time: {
                     $sum: { $cond: [ { $eq: ["$category", "social_media"] }, "$usage_time", 0 ] }
                 }
             }}
         ]);

         res.json(usageStats[0] || { total_screen_time: 0, total_unlocks: 0, night_usage_time: 0, social_media_time: 0 });
     } catch (err) {
         next(err);
     }
};

const getWeeklyUsage = async (req, res, next) => {
    try {
        const userId = req.user.id;
        
        const startOfWeek = new Date();
        startOfWeek.setDate(startOfWeek.getDate() - 7);
        startOfWeek.setHours(0, 0, 0, 0);

        const weeklyStats = await UsageLog.aggregate([
            { $match: { user_id: userId, timestamp: { $gte: startOfWeek } } },
            { $group: {
                _id: { $dayOfWeek: "$timestamp" },
                total_screen_time: { $sum: "$usage_time" },
                social_media_time: {
                    $sum: { $cond: [ { $eq: ["$category", "social_media"] }, "$usage_time", 0 ] }
                }
            }},
            { $sort: { _id: 1 } }
        ]);

        res.json(weeklyStats);
    } catch (err) {
        next(err);
    }
};

const getMostUsedApps = async (req, res, next) => {
    try {
        const userId = req.user.id;
        
        const startOfWeek = new Date();
        startOfWeek.setDate(startOfWeek.getDate() - 7);

        const appsUsage = await UsageLog.aggregate([
            { $match: { user_id: userId, timestamp: { $gte: startOfWeek } } },
            { $group: {
                _id: "$app_name",
                total_time: { $sum: "$usage_time" },
                category: { $first: "$category" }
            }},
            { $sort: { total_time: -1 } },
            { $limit: 10 }
        ]);

        res.json(appsUsage);
    } catch (err) {
        next(err);
    }
};

const FocusSession = require('../models/FocusSession');

const getAddictionScore = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

        // 1. Get daily usage stats
        const dailyStats = await UsageLog.aggregate([
            { $match: { user_id: userId, timestamp: { $gte: twentyFourHoursAgo } } },
            { $group: {
                _id: null,
                daily_screen_time: { $sum: "$usage_time" },
                social_media_usage: { $sum: { $cond: [{ $eq: ["$category", "social_media"] }, "$usage_time", 0] } },
                night_usage: { $sum: { $cond: ["$is_night_usage", "$usage_time", 0] } },
                unlock_frequency: { $sum: "$unlock_count" }
            }}
        ]);

        // 2. Get focus session completion rate (last 7 days)
        const focusStats = await FocusSession.aggregate([
            { $match: { user_id: userId, status: { $in: ['completed', 'interrupted'] }, start_time: { $gte: sevenDaysAgo } } },
            { $group: {
                _id: null,
                total_sessions: { $sum: 1 },
                completed_sessions: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } }
            }}
        ]);

        const usage = dailyStats[0] || { daily_screen_time: 0, social_media_usage: 0, night_usage: 0, unlock_frequency: 0 };
        const focus = focusStats[0] || { total_sessions: 0, completed_sessions: 0 };

        // 3. Compute individual factor scores (0-20 each, total max = 100)
        // Factor 1: Daily screen time (0-20). >480 min (8h) = max risk
        const screenScore = Math.min(20, Math.round((usage.daily_screen_time / 480) * 20));

        // Factor 2: Social media usage (0-20). >180 min (3h) = max risk
        const socialScore = Math.min(20, Math.round((usage.social_media_usage / 180) * 20));

        // Factor 3: Night usage (0-20). >120 min (2h) = max risk
        const nightScore = Math.min(20, Math.round((usage.night_usage / 120) * 20));

        // Factor 4: Unlock/app switching frequency (0-20). >150 unlocks = max risk
        const switchScore = Math.min(20, Math.round((usage.unlock_frequency / 150) * 20));

        // Factor 5: Focus session completion (0-20, inverted — high completion = low risk)
        let focusScore = 20; // Default high risk if no sessions
        if (focus.total_sessions > 0) {
            const completionRate = focus.completed_sessions / focus.total_sessions;
            focusScore = Math.round((1 - completionRate) * 20);
        }

        const totalScore = Math.min(100, screenScore + socialScore + nightScore + switchScore + focusScore);

        // 4. Determine level
        let level = 'Low';
        if (totalScore >= 60) level = 'High';
        else if (totalScore >= 30) level = 'Moderate';

        // 5. Confidence based on data availability
        let dataPoints = 0;
        if (usage.daily_screen_time > 0) dataPoints++;
        if (usage.social_media_usage > 0) dataPoints++;
        if (usage.night_usage > 0) dataPoints++;
        if (usage.unlock_frequency > 0) dataPoints++;
        if (focus.total_sessions > 0) dataPoints++;
        const confidence = Math.round((dataPoints / 5) * 100);

        res.status(200).json({
            score: totalScore,
            level,
            confidence,
            factors: {
                daily_screen_time: { value: usage.daily_screen_time, contribution: screenScore },
                social_media_usage: { value: usage.social_media_usage, contribution: socialScore },
                night_usage: { value: usage.night_usage, contribution: nightScore },
                app_switching: { value: usage.unlock_frequency, contribution: switchScore },
                focus_completion: { value: focus.total_sessions > 0 ? Math.round((focus.completed_sessions / focus.total_sessions) * 100) : 0, contribution: focusScore }
            }
        });
    } catch (err) {
        next(err);
    }
};

module.exports = { logSession, getDailyUsage, getWeeklyUsage, getMostUsedApps, getAddictionScore };
