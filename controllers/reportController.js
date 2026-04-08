const UsageLog = require('../models/UsageLog');
const FocusSession = require('../models/FocusSession');
const Prediction = require('../models/Prediction');

const getWeeklyReport = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const now = new Date();
        const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
        const fourteenDaysAgo = new Date(now - 14 * 24 * 60 * 60 * 1000);

        // ── 1. Weekly usage by day ──
        const dailyBreakdown = await UsageLog.aggregate([
            { $match: { user_id: userId, timestamp: { $gte: sevenDaysAgo } } },
            { $group: {
                _id: { $dayOfWeek: "$timestamp" },
                screen_time: { $sum: "$usage_time" },
                social_media: { $sum: { $cond: [{ $eq: ["$category", "social_media"] }, "$usage_time", 0] } },
                unlocks: { $sum: "$unlock_count" },
                night_usage: { $sum: { $cond: ["$is_night_usage", "$usage_time", 0] } }
            }},
            { $sort: { _id: 1 } }
        ]);

        // ── 2. Previous week for comparison ──
        const prevWeek = await UsageLog.aggregate([
            { $match: { user_id: userId, timestamp: { $gte: fourteenDaysAgo, $lt: sevenDaysAgo } } },
            { $group: {
                _id: null,
                total_screen_time: { $sum: "$usage_time" },
                total_social: { $sum: { $cond: [{ $eq: ["$category", "social_media"] }, "$usage_time", 0] } }
            }}
        ]);

        // ── 3. Current week totals ──
        const currentWeek = await UsageLog.aggregate([
            { $match: { user_id: userId, timestamp: { $gte: sevenDaysAgo } } },
            { $group: {
                _id: null,
                total_screen_time: { $sum: "$usage_time" },
                total_social: { $sum: { $cond: [{ $eq: ["$category", "social_media"] }, "$usage_time", 0] } },
                total_night: { $sum: { $cond: ["$is_night_usage", "$usage_time", 0] } },
                total_unlocks: { $sum: "$unlock_count" }
            }}
        ]);

        // ── 4. Most used apps ──
        const topApps = await UsageLog.aggregate([
            { $match: { user_id: userId, timestamp: { $gte: sevenDaysAgo } } },
            { $group: { _id: "$app_name", total_time: { $sum: "$usage_time" }, category: { $first: "$category" } } },
            { $sort: { total_time: -1 } },
            { $limit: 5 }
        ]);

        // ── 5. Focus sessions ──
        const focusData = await FocusSession.aggregate([
            { $match: { user_id: userId, status: { $in: ['completed', 'interrupted'] }, start_time: { $gte: sevenDaysAgo } } },
            { $group: {
                _id: null,
                total_sessions: { $sum: 1 },
                completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
                total_focus_time: { $sum: "$actual_duration" },
                avg_score: { $avg: "$productivity_score" },
                total_distractions: { $sum: "$distractions_blocked" }
            }}
        ]);

        // ── 6. Addiction score history ──
        const scoreHistory = await Prediction.find({ user_id: userId })
            .sort({ created_at: -1 }).limit(7).lean();

        // ── 7. Generate AI insights ──
        const curr = currentWeek[0] || { total_screen_time: 0, total_social: 0, total_night: 0, total_unlocks: 0 };
        const prev = prevWeek[0] || { total_screen_time: 0, total_social: 0 };
        const focus = focusData[0] || { total_sessions: 0, completed: 0, total_focus_time: 0, avg_score: 0, total_distractions: 0 };

        const insights = [];
        const recommendations = [];

        // Usage trend
        if (prev.total_screen_time > 0) {
            const pctChange = Math.round(((curr.total_screen_time - prev.total_screen_time) / prev.total_screen_time) * 100);
            if (pctChange < 0) {
                insights.push({ type: 'positive', text: `Screen time decreased by ${Math.abs(pctChange)}% compared to last week. Great progress!` });
            } else if (pctChange > 15) {
                insights.push({ type: 'warning', text: `Screen time increased by ${pctChange}% this week. Consider setting daily limits.` });
            } else {
                insights.push({ type: 'neutral', text: `Screen time remained relatively stable (${pctChange > 0 ? '+' : ''}${pctChange}% vs last week).` });
            }
        } else {
            insights.push({ type: 'neutral', text: `This is your first full week of tracking. Baseline data is being established.` });
        }

        // Social media
        if (curr.total_social > 180) {
            insights.push({ type: 'warning', text: `Social media consumed ${Math.round(curr.total_social)} mins this week — consider reducing by 20%.` });
            recommendations.push("Set a 30-minute daily social media cap using Focus Mode.");
        } else if (curr.total_social > 0) {
            insights.push({ type: 'positive', text: `Social media usage is under control at ${Math.round(curr.total_social)} minutes this week.` });
        }

        // Night usage
        if (curr.total_night > 120) {
            insights.push({ type: 'warning', text: `Night screen time totaled ${Math.round(curr.total_night)} mins. This may impact sleep quality.` });
            recommendations.push("Try enabling 'No screens after 9 PM' habit intervention.");
        }

        // Focus sessions
        if (focus.total_sessions > 0) {
            const completionRate = Math.round((focus.completed / focus.total_sessions) * 100);
            insights.push({ type: completionRate > 70 ? 'positive' : 'warning', text: `Focus session completion rate: ${completionRate}% (${focus.completed}/${focus.total_sessions} sessions).` });
            if (focus.avg_score > 70) {
                insights.push({ type: 'positive', text: `Average productivity score of ${Math.round(focus.avg_score)}/100 — excellent focus discipline.` });
            }
        } else {
            recommendations.push("Start using Focus Mode to build deep work habits.");
        }

        // App switching
        if (curr.total_unlocks > 200) {
            insights.push({ type: 'warning', text: `High app switching detected (${curr.total_unlocks} unlocks). This fragments your attention.` });
            recommendations.push("Disable non-essential notifications to reduce compulsive checking.");
        }

        // Always add a general recommendation
        recommendations.push("Review your most-used apps and ask: do they align with your goals?");

        res.status(200).json({
            period: {
                start: sevenDaysAgo.toISOString(),
                end: now.toISOString()
            },
            summary: {
                total_screen_time: curr.total_screen_time,
                total_social_media: curr.total_social,
                total_night_usage: curr.total_night,
                total_unlocks: curr.total_unlocks,
                prev_week_screen_time: prev.total_screen_time
            },
            daily_breakdown: dailyBreakdown,
            top_apps: topApps,
            focus: {
                total_sessions: focus.total_sessions,
                completed: focus.completed,
                total_focus_time: focus.total_focus_time,
                avg_productivity_score: Math.round(focus.avg_score || 0),
                total_distractions_blocked: focus.total_distractions
            },
            score_history: scoreHistory.reverse(),
            insights,
            recommendations
        });

    } catch (err) {
        console.error("Report generation error:", err);
        next(err);
    }
};

module.exports = { getWeeklyReport };
