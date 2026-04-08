const mongoose = require('mongoose');

const usageLogSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  app_name: {
    type: String,
    required: true
  },
  category: {
    type: String,
    enum: ['social_media', 'productivity', 'entertainment', 'gaming', 'other'],
    default: 'other'
  },
  usage_time: {
    type: Number, // duration in minutes
    required: true
  },
  unlock_count: {
    type: Number,
    default: 0
  },
  is_night_usage: {
    type: Boolean,
    default: false
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('UsageLog', usageLogSchema);
