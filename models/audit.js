// audit.js - audit model
const mongoose = require('mongoose');

const auditSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  template: { type: mongoose.Schema.Types.ObjectId, ref: 'Template', required: true },
  response: { type: Object, required: true }, // audit answers
  score: { type: Number },
  passed: { type: Boolean, default: false },
  status: { type: String, enum: ['passed', 'failed', 'pending'], default: 'pending' },
}, { timestamps: true });

module.exports = mongoose.model('Audit', auditSchema);
