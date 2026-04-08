const mongoose = require('mongoose');

const focusSessionSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  start_time: {
    type: Date,
    required: true,
    default: Date.now
  },
  end_time: {
    type: Date
  },
  intended_duration: {
    type: Number, // duration in minutes requested by user
    required: true
  },
  actual_duration: {
    type: Number, // duration in minutes actually completed
    default: 0
  },
  blocked_apps: [{
    type: String
  }],
  distractions_blocked: {
    type: Number,
    default: 0
  },
  productivity_score: {
    type: Number, // 0-100 indicating how well they focused
    default: 0
  },
  status: {
    type: String,
    enum: ['active', 'completed', 'interrupted'],
    default: 'active'
  },
  blocked_attempts: [{
    app_package: String,
    app_name: String,
    blocked_at: { type: Date, default: Date.now },
  }],
  emergency_breaks: {
    type: Number,
    default: 0
  },
  is_real_blocking: {
    type: Boolean,
    default: false
  }
});

module.exports = mongoose.model('FocusSession', focusSessionSchema);
