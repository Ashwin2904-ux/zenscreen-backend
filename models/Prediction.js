const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  addiction_level: {
    type: String, // e.g., 'Low', 'Moderate', 'High'
    required: true
  },
  confidence: {
    type: Number, // Percentage 0-100 indicating model confidence
    required: true
  },
  created_at: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Prediction', predictionSchema);
