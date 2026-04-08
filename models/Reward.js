const mongoose = require('mongoose');

const rewardSchema = new mongoose.Schema({
    badge_id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, required: true },
    required_points: { type: Number, default: 0 },
    icon: { type: String, default: '🏆' }
});

module.exports = mongoose.model('Reward', rewardSchema);
