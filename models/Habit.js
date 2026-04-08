const mongoose = require('mongoose');

const habitSchema = new mongoose.Schema({
    habit_title: { type: String, required: true },
    description: { type: String, required: true },
    category: { type: String, required: true },
    impact_level: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
    icon: { type: String, default: '⭐' }
});

module.exports = mongoose.model('Habit', habitSchema);
