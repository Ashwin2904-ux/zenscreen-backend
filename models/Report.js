const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
    user_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    report_type: {
        type: String,
        enum: ['weekly', 'monthly', 'daily'],
        default: 'weekly'
    },
    summary_data: {
        type: Object,
        required: true
    },
    generated_at: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Report', reportSchema);
