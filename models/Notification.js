const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    user_id: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, enum: ['alert', 'success', 'warning', 'info'], default: 'info' },
    is_read: { type: Boolean, default: false },
    created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Notification', notificationSchema);
