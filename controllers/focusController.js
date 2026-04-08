const FocusSession = require('../models/FocusSession');
const { createNotification } = require('./notificationController');

// Helper to calculate productivity score (0-100)
const calculateScore = (actual, intended, distractionsBlocked) => {
    // Basic heuristic: 
    // + points for ratio of actual to intended time
    // + points if you blocked many distractions (proved you stayed focused)
    if (intended === 0) return 0;
    
    let completionRatio = actual / intended;
    if (completionRatio > 1) completionRatio = 1;
    
    let baseScore = completionRatio * 80; // up to 80 points for time
    
    // up to 20 bonus points for blocking distractions seamlessly
    let distractionBonus = Math.min(distractionsBlocked * 2, 20); 
    
    // If they quit way early, penalize heavily
    if (completionRatio < 0.5) return Math.round(baseScore);
    
    return Math.round(baseScore + distractionBonus);
};

const startSession = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { duration, blockedApps } = req.body;
        
        // Prevent starting multiple sessions
        const existingActive = await FocusSession.findOne({ user_id: userId, status: 'active' });
        if (existingActive) {
            return res.status(400).json({ error: "A focus session is already active" });
        }

        const session = new FocusSession({
            user_id: userId,
            intended_duration: duration || 25,
            blocked_apps: blockedApps || [],
            status: 'active'
        });

        await session.save();
        res.status(201).json(session);
    } catch (err) {
        next(err);
    }
};

const endSession = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { blockedCount = 0, isRealBlocking = false, emergencyBreaks = 0, blockedAttempts = [] } = req.body;
        
        // In a real app we might pass sessionId, but since a user only has 1 active session:
        const session = await FocusSession.findOne({ user_id: userId, status: 'active' });
        
        if (!session) {
            return res.status(404).json({ error: "No active focus session found" });
        }

        const now = new Date();
        const durationMs = now - session.start_time;
        const actualMinutes = Math.floor(durationMs / 60000);
        
        // Use real distractions if available, else mock for simulated sessions
        let distractions = isRealBlocking ? blockedCount : Math.floor(Math.random() * (actualMinutes / 2 + 1)) + 1;
        
        let score = calculateScore(actualMinutes, session.intended_duration, distractions);
        
        // Penalize emergency breaks
        if (emergencyBreaks > 0) {
            score -= (emergencyBreaks * 5); // minus 5 points per break
            if (score < 0) score = 0;
        }

        // Determine if they completed requested time or interrupted early
        session.end_time = now;
        session.actual_duration = actualMinutes;
        session.distractions_blocked = distractions;
        session.productivity_score = score;
        session.status = actualMinutes >= session.intended_duration ? 'completed' : 'interrupted';
        session.is_real_blocking = isRealBlocking;
        session.emergency_breaks = emergencyBreaks;
        if (blockedAttempts.length > 0) {
            session.blocked_attempts = blockedAttempts;
        }
        
        await session.save();
        
        if (session.status === 'completed') {
            await createNotification(userId, `Great job! You completed a ${actualMinutes} minute focus session.`, 'success');
        } else if (actualMinutes > 5) {
             await createNotification(userId, `Focus session interrupted after ${actualMinutes} minutes. Keep trying!`, 'info');
        }
        
        res.status(200).json(session);
    } catch (err) {
        next(err);
    }
};

const getStats = async (req, res, next) => {
    try {
        const userId = req.user.id;
        
        // Fetch all completed/interrupted sessions 
        // Or aggregate them directly via Mongoose
        const stats = await FocusSession.aggregate([
            { $match: { user_id: userId, status: { $in: ['completed', 'interrupted'] } } },
            { $group: {
                _id: null,
                total_focus_time: { $sum: "$actual_duration" },
                total_distractions_blocked: { $sum: "$distractions_blocked" },
                total_sessions: { $sum: 1 },
                avg_score: { $avg: "$productivity_score" },
                // Deep work sessions defined as actual_duration >= 45 mins
                deep_work_sessions: {
                    $sum: { $cond: [ { $gte: ["$actual_duration", 45] }, 1, 0 ] }
                }
            }}
        ]);
        
        if (!stats.length) {
            return res.status(200).json({
                total_focus_time: 0,
                total_distractions_blocked: 0,
                total_sessions: 0,
                avg_session_length: 0,
                deep_work_sessions: 0,
                avg_score: 0
            });
        }
        
        const data = stats[0];
        const avg_session_length = data.total_sessions > 0 ? Math.round(data.total_focus_time / data.total_sessions) : 0;
        
        res.status(200).json({
            ...data,
            avg_session_length
        });
        
    } catch (err) {
        next(err);
    }
};

module.exports = { startSession, endSession, getStats };
