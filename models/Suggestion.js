const mongoose = require('mongoose');

const suggestionSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  suggestion: {
    type: String,
    required: true
  },
  category: {
    type: String, // e.g., 'Screen Time', 'App Limits', 'Sleep'
    required: true
  },
  created_at: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Suggestion', suggestionSchema);
