// // templates.js - template model
// const mongoose = require('mongoose');

// const weightSchema = new mongoose.Schema({ id: String, type: String, weight: Number }, { _id: false });

// const templateSchema = new mongoose.Schema({
//   title: { type: String, required: true },
//   body: { type: Object, required: true }, // template json (sections/questions)
//   scoring: {
//     enabled: { type: Boolean, default: false },
//     weights: { type: [weightSchema], default: [] },
//     threshold: { type: Number, default: 80 },
//   },
//   criticalQuestions: { type: [String], default: [] },
//   status: { type: String, enum: ['draft', 'published'], default: 'draft' },
//   createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
// }, { timestamps: true });

// module.exports = mongoose.model('Template', templateSchema);

// models/Template.js
const mongoose = require('mongoose');

const optionSchema = new mongoose.Schema({
  // for simple string options we store them as value, but allow expansion later
  value: { type: String, required: true }
}, { _id: false });

const sectionSchema = new mongoose.Schema({
  id: { type: String, required: true }, // client-generated id (timestamp string in your example)
  title: { type: String, required: true },
  description: { type: String, default: '' }
}, { _id: false });

const questionSchema = new mongoose.Schema({
  id: { type: String, required: true }, // client-generated id
  sectionId: { type: String, required: true }, // matches section.id
  type: { type: String, required: true, enum: ['text', 'multi', 'number', 'checkbox', 'radio', 'date', 'photo', 'boolean'] },
  text: { type: String, required: true },
  required: { type: Boolean, default: false },
  // optional options array (only meaningful for multi/radio/checkbox)
  options: { type: [optionSchema], default: [] },
  // allow question-level meta (placeholder, helpText, validations, etc.)
  meta: {
    placeholder: { type: String },
    helpText: { type: String },
    min: { type: Number },
    max: { type: Number }
  }
}, { _id: false });

const weightSchema = new mongoose.Schema({
  id: { type: String, required: true },     // id of section or question
  type: { type: String, required: true, enum: ['section', 'question'] },
  weight: { type: Number, required: true, min: 0 }
}, { _id: false });

const scoringSchema = new mongoose.Schema({
  enabled: { type: Boolean, default: false },
  weights: { type: [weightSchema], default: [] },
  threshold: { type: Number, default: 80, min: 0, max: 100 }
}, { _id: false });

const logicRuleSchema = new mongoose.Schema({
  // simple generic logic rule — keep flexible so you can evolve format later
  // Example: {whenQuestionId: 'q1', operator: 'equals', value: 'Yes', showSections: ['s2']}
  whenQuestionId: { type: String, required: true },
  operator: { type: String, required: true }, // e.g. equals, notEquals, in, notIn, greaterThan ...
  value: { type: mongoose.Schema.Types.Mixed, required: true },
  // what to do when rule matches (show/hide sections/questions)
  action: {
    type: { type: String, enum: ['show', 'hide', 'jump'], required: true },
    targetSections: { type: [String], default: [] },
    targetQuestions: { type: [String], default: [] }
  }
}, { _id: false });

const metaSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, default: '' },
  category: { type: String, default: '' }
}, { _id: false });

const templateSchema = new mongoose.Schema({
  // keep backward-compatible top-level title if needed, but prefer meta.name
  title: { type: String },

  // meta block for human-readable info
  meta: { type: metaSchema, required: true },

  // arrays of structured content
  sections: { type: [sectionSchema], default: [] },
  questions: { type: [questionSchema], default: [] },

  // optional logic rules array
  logic: { type: [logicRuleSchema], default: [] },

  // scoring object
  scoring: { type: scoringSchema, default: () => ({ enabled: false, weights: [], threshold: 80 }) },

  // list of question ids considered critical
  criticalQuestions: { type: [String], default: [] },

  // status & publishing
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

  // exported/metadata timestamps
  exportedAt: { type: Date },
  // keep full raw `body` as optional for backwards compatibility with prior data shape
  body: { type: mongoose.Schema.Types.Mixed },

}, { timestamps: true });

// index for fast lookup by status
templateSchema.index({ status: 1 });

module.exports = mongoose.model('Template', templateSchema);
