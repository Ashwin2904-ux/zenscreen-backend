const mongoose = require('mongoose');

const userRewardsSchema = new mongoose.Schema({
    user_id: { type: String, required: true, unique: true },
    total_points: { type: Number, default: 0 },
    badges: [{
        badge_id: String,
        name: String,
        icon: String,
        description: String,
        earned_at: { type: Date, default: Date.now }
    }],
    // Granular point history for audit
    point_history: [{
        amount: Number,
        reason: String,
        created_at: { type: Date, default: Date.now }
    }]
}, { timestamps: true });

module.exports = mongoose.model('UserRewards', userRewardsSchema);
