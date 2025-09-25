// controllers/templateController.js
// const Template = require('../models/Template'); // adjust path if needed
const Template = require('../models/tempates');

const Joi = require('joi');

/**
 * Validation schemas
 */
const sectionJoi = Joi.object({
  id: Joi.string().required(),
  title: Joi.string().required(),
  description: Joi.string().allow('').optional()
});

const questionJoi = Joi.object({
  id: Joi.string().required(),
  sectionId: Joi.string().required(),
  type: Joi.string().valid('text','multi','number','checkbox','radio','date','photo','boolean').required(),
  text: Joi.string().required(),
  required: Joi.boolean().default(false),
  options: Joi.array().items(Joi.string()).optional(),
  meta: Joi.object().optional()
});

const weightJoi = Joi.object({
  id: Joi.string().required(),
  type: Joi.string().valid('section','question').required(),
  weight: Joi.number().min(0).required()
});

const scoringJoi = Joi.object({
  enabled: Joi.boolean().default(false),
  weights: Joi.array().items(weightJoi).optional(),
  threshold: Joi.number().min(0).max(100).default(80)
}).optional();

const createSchema = Joi.object({
  // prefer meta.name but keep title as optional top-level for backward compatibility
  title: Joi.string().optional(),
  meta: Joi.object({
    name: Joi.string().required(),
    description: Joi.string().allow('').optional(),
    category: Joi.string().allow('').optional()
  }).required(),
  sections: Joi.array().items(sectionJoi).default([]),
  questions: Joi.array().items(questionJoi).default([]),
  logic: Joi.array().items(Joi.object()).default([]),
  scoring: scoringJoi,
  criticalQuestions: Joi.array().items(Joi.string()).default([]),
  exportedAt: Joi.date().optional(),
  body: Joi.any().optional()
});

const updateDraftSchema = Joi.object({
  title: Joi.string().optional(),
  meta: Joi.object({
    name: Joi.string().optional(),
    description: Joi.string().allow('').optional(),
    category: Joi.string().allow('').optional()
  }).optional(),
  sections: Joi.array().items(sectionJoi).optional(),
  questions: Joi.array().items(questionJoi).optional(),
  logic: Joi.array().items(Joi.object()).optional(),
  scoring: scoringJoi,
  criticalQuestions: Joi.array().items(Joi.string()).optional(),
  exportedAt: Joi.date().optional(),
  body: Joi.any().optional()
});

/**
 * Utility validators
 */
function validateSectionQuestionRefs(sections = [], questions = []) {
  const sectionIds = new Set(sections.map(s => String(s.id)));
  // ensure each question.sectionId exists
  for (const q of questions) {
    if (!sectionIds.has(String(q.sectionId))) {
      return { ok: false, message: `Question ${q.id} references unknown sectionId ${q.sectionId}` };
    }
  }
  return { ok: true };
}

function validateWeights(weights = [], sectionIds = new Set(), questionIds = new Set()) {
  let sum = 0;
  for (const w of weights) {
    const t = String(w.type);
    const id = String(w.id);
    if (t === 'section' && !sectionIds.has(id)) {
      return { ok: false, message: `Weight references unknown section id ${id}` };
    }
    if (t === 'question' && !questionIds.has(id)) {
      return { ok: false, message: `Weight references unknown question id ${id}` };
    }
    sum += Number(w.weight || 0);
  }
  // allow floating point tolerance
  if (Math.round(sum) !== 100) {
    return { ok: false, message: `Weights must sum to 100 (current sum: ${sum})` };
  }
  return { ok: true };
}

/**
 * Controller exports
 */
exports.create = async (req, res) => {
  const { error, value } = createSchema.validate(req.body, { abortEarly: false });
  if (error) return res.status(400).json({ msg: error.details.map(d => d.message).join(', ') });

  try {
    // normalize question options: accept array of strings or objects
    function normalizeQuestionsOptions(questions = []) {
      return questions.map(q => {
        const copied = { ...q };
        if (Array.isArray(copied.options)) {
          copied.options = copied.options.map(o => {
            if (o && typeof o === 'object' && o.value !== undefined) return o; // already proper shape
            return { value: String(o) };
          });
        }
        return copied;
      });
    }

    // Validate cross refs between sections and questions
    const sections = value.sections || [];
    const questions = normalizeQuestionsOptions(value.questions || []);
    const refCheck = validateSectionQuestionRefs(sections, questions);
    if (!refCheck.ok) return res.status(400).json({ msg: refCheck.message });

    // Validate scoring weights if enabled
    if (value.scoring && value.scoring.enabled) {
      const sectionIds = new Set(sections.map(s => String(s.id)));
      const questionIds = new Set(questions.map(q => String(q.id)));
      const wCheck = validateWeights(value.scoring.weights || [], sectionIds, questionIds);
      if (!wCheck.ok) return res.status(400).json({ msg: wCheck.message });
    }

    const payload = {
      title: value.title || value.meta?.name,
      meta: value.meta,
      sections: value.sections,
      questions: questions,
      logic: value.logic || [],
      scoring: value.scoring || { enabled: false, weights: [], threshold: 80 },
      criticalQuestions: value.criticalQuestions || [],
      exportedAt: value.exportedAt,
      body: value.body || req.body // keep raw body if provided
    };

    // attach createdBy if available (from auth middleware)
    if (req.user && req.user.id) payload.createdBy = req.user.id;

    const temp = new Template(payload);
    await temp.save();
    return res.json({ msg: 'Template created', temp });
  } catch (err) {
    console.error('create template error', err);
    return res.status(500).json({ msg: 'Server error' });
  }
};

exports.list = async (req, res) => {
  try {
    const temps = await Template.find().sort({ createdAt: -1 });
    return res.json(temps);
  } catch (err) {
    console.error('list templates error', err);
    return res.status(500).json({ msg: 'Server error' });
  }
};

exports.getById = async (req, res) => {
  try {
    const temp = await Template.findById(req.params.id);
    if (!temp) return res.status(404).json({ msg: 'Template not found' });
    return res.json({ temp });
  } catch (err) {
    console.error('get template error', err);
    return res.status(500).json({ msg: 'Server error' });
  }
};

// save/update draft (no publish)
exports.saveDraft = async (req, res) => {
  const { error, value } = updateDraftSchema.validate(req.body, { abortEarly: false });
  if (error) return res.status(400).json({ msg: error.details.map(d => d.message).join(', ') });

  try {
    const temp = await Template.findById(req.params.id);
    if (!temp) return res.status(404).json({ msg: 'Template not found' });

    // Merge updates (only fields provided)
    if (value.title) temp.title = value.title;
    if (value.meta) temp.meta = { ...temp.meta?.toObject?.() ?? temp.meta, ...value.meta };
    if (value.sections) temp.sections = value.sections;
    if (value.questions) {
      // normalize incoming question.options if present
      const normalized = (value.questions || []).map(q => {
        const copied = { ...q };
        if (Array.isArray(copied.options)) {
          copied.options = copied.options.map(o => (o && typeof o === 'object' && o.value !== undefined) ? o : { value: String(o) });
        }
        return copied;
      });
      temp.questions = normalized;
    }
    if (value.logic) temp.logic = value.logic;
    if (typeof value.scoring !== 'undefined') temp.scoring = value.scoring;
    if (typeof value.criticalQuestions !== 'undefined') temp.criticalQuestions = value.criticalQuestions;
    if (value.exportedAt) temp.exportedAt = value.exportedAt;
    if (typeof value.body !== 'undefined') temp.body = value.body;

    // Validate section/question cross refs after update (if those arrays exist)
    const sections = temp.sections || [];
    const questions = temp.questions || [];
    const refCheck = validateSectionQuestionRefs(sections, questions);
    if (!refCheck.ok) return res.status(400).json({ msg: refCheck.message });

    // If scoring enabled, validate weights reference and sum
    if (temp.scoring && temp.scoring.enabled) {
      const sectionIds = new Set(sections.map(s => String(s.id)));
      const questionIds = new Set(questions.map(q => String(q.id)));
      const wCheck = validateWeights(temp.scoring.weights || [], sectionIds, questionIds);
      if (!wCheck.ok) return res.status(400).json({ msg: wCheck.message });
    }

    // Validate criticalQuestions refer to existing questions
    if (temp.criticalQuestions && temp.criticalQuestions.length > 0) {
      const qIds = new Set((temp.questions || []).map(q => String(q.id)));
      for (const cq of temp.criticalQuestions) {
        if (!qIds.has(String(cq))) return res.status(400).json({ msg: `Critical question id invalid: ${cq}` });
      }
    }

    temp.status = 'draft';
    await temp.save();
    return res.json({ msg: 'Draft saved', temp });
  } catch (err) {
    console.error('saveDraft error', err);
    return res.status(500).json({ msg: 'Server error' });
  }
};

// publish template with validation
exports.publish = async (req, res) => {
  try {
    const temp = await Template.findById(req.params.id);
    if (!temp) return res.status(404).json({ msg: 'Template not found' });

    // Ensure sections & questions exist
    const sections = temp.sections || [];
    const questions = temp.questions || [];

    if (sections.length === 0) return res.status(400).json({ msg: 'Cannot publish template with no sections' });
    if (questions.length === 0) return res.status(400).json({ msg: 'Cannot publish template with no questions' });

    // Validate section/question cross refs
    const refCheck = validateSectionQuestionRefs(sections, questions);
    if (!refCheck.ok) return res.status(400).json({ msg: refCheck.message });

    // scoring validation
    if (temp.scoring && temp.scoring.enabled) {
      const sectionIds = new Set(sections.map(s => String(s.id)));
      const questionIds = new Set(questions.map(q => String(q.id)));
      const wCheck = validateWeights(temp.scoring.weights || [], sectionIds, questionIds);
      if (!wCheck.ok) return res.status(400).json({ msg: wCheck.message });
    }

    // criticalQuestions validation
    if (temp.criticalQuestions && temp.criticalQuestions.length) {
      const qIds = new Set(questions.map(q => String(q.id)));
      for (const cq of temp.criticalQuestions) {
        if (!qIds.has(String(cq))) return res.status(400).json({ msg: `Critical question id invalid: ${cq}` });
      }
    }

    temp.status = 'published';
    await temp.save();
    return res.json({ msg: 'Published', temp });
  } catch (err) {
    console.error('publish error', err);
    return res.status(500).json({ msg: 'Server error' });
  }
};

// optional: delete template
exports.remove = async (req, res) => {
  try {
    const temp = await Template.findByIdAndDelete(req.params.id);
    if (!temp) return res.status(404).json({ msg: 'Template not found' });
    return res.json({ msg: 'Template deleted', temp });
  } catch (err) {
    console.error('delete template error', err);
    return res.status(500).json({ msg: 'Server error' });
  }
};

