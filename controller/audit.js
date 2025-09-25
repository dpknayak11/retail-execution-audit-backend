// audit.js - scoring and submit (idempotent + mode aware)
// const audit = require('../models/audit');
const Audit = require('../models/audit');
const Template = require('../models/tempates');
const Joi = require('joi');

// helper: compute by section weighting
function computeScoreBySection(template, response) {
  // scoring.weights: [{ id, type: 'section'|'question', weight }]
  const weights = (template.scoring && template.scoring.weights) || [];
  const weightMap = {};
  for (const w of weights) weightMap[String(w.id)] = Number(w.weight || 0);

  let totalScore = 0;
  // for each section compute earned points ratio then scale by section weight
  for (const sec of (template.sections || [])) {
    const secWeight = weightMap[String(sec.id)] || 0; // percent of total
    let totalPts = 0, earned = 0;
    for (const q of (template.questions || []).filter(q => q.sectionId === sec.id)) {
      const qid = String(q.id);
      const pts = Number(q.points || 1);
      totalPts += pts;
      const ans = response[qid];
      if (ans !== undefined && ans !== null) {
        if (q.match !== undefined) {
          if (String(ans) === String(q.match)) earned += pts; // exact match
        } else {
          if (ans === true || ans === 'true' || ans === 'yes') earned += pts;
          else if (typeof ans === 'number' || (typeof ans === 'string' && ans.trim() !== '')) earned += pts;
        }
      }
    }
    const secScore = totalPts > 0 ? (earned / totalPts) * secWeight : 0;
    totalScore += secScore;
  }
  return totalScore; // expects weights sum to 100
}

// helper: compute by question-level weights
function computeScoreByQuestion(template, response) {
  const weights = (template.scoring && template.scoring.weights) || [];
  const weightMap = {};
  for (const w of weights) weightMap[String(w.id)] = Number(w.weight || 0);
  let total = 0;
  for (const q of (template.questions || [])) {
    const qid = String(q.id);
    const w = weightMap[qid] || 0;
    const ans = response[qid];
    let earned = 0;
    if (ans !== undefined && ans !== null) {
      if (q.match !== undefined) {
        if (String(ans) === String(q.match)) earned = w;
      } else {
        if (ans === true || ans === 'true' || ans === 'yes') earned = w;
        else if (typeof ans === 'number' || (typeof ans === 'string' && ans.trim() !== '')) earned = w;
      }
    }
    total += earned;
  }
  return total; // out of 100
}

// submit audit (idempotent via clientAuditId)
exports.submit = async (req, res) => {
  const schema = Joi.object({ templateId: Joi.string().required(), response: Joi.object().required(), clientAuditId: Joi.string().optional(), meta: Joi.object().optional() });
  const { error } = schema.validate(req.body);
  if (error) return res.status(400).json({ msg: error.details[0].message });
  try {
    const { templateId, response, clientAuditId, meta } = req.body;
    // idempotency: check existing
    if (clientAuditId) {
      const existing = await Audit.findOne({ clientAuditId: clientAuditId, user: req.user.id, template: templateId });
      if (existing) return res.json({ msg: 'Audit already submitted', audit: existing });
    }

    const temp = await Template.findById(templateId);
    if (!temp) return res.status(404).json({ msg: 'Template not found' });

    const scoring = temp.scoring || { enabled: false, weights: [], threshold: 0 };
    let totalScore = 0;

    if (scoring.enabled) {
      const mode = temp.scoring.mode || 'section'; // default
      if (mode === 'question') totalScore = computeScoreByQuestion(temp, response);
      else totalScore = computeScoreBySection(temp, response);
    } else {
      // fallback simple percent
      const keys = Object.keys(response || {});
      const yes = keys.filter(k => response[k] === true || response[k] === 'true' || response[k] === 'yes').length;
      totalScore = keys.length ? (yes / keys.length) * 100 : 0;
    }

    // critical question rule: any critical unanswered or non-compliant => fail
    let criticalFail = false;
    for (const cq of (temp.criticalQuestions || [])) {
      const ans = response[String(cq)];
      if (ans === undefined || ans === null || ans === false || ans === 'no' || ans === 'false' || (typeof ans === 'string' && ans.trim() === '')) { criticalFail = true; break; }
    }

    const passed = (!criticalFail) && (Math.round(totalScore) >= (scoring.threshold || 0));

    // save audit
    const audit = new Audit({ user: req.user.id, template: templateId, response, score: Math.round(totalScore), passed, status: passed ? 'passed' : 'failed' });
    // attach optional fields if provided (will be ignored by schema if not defined)
    if (clientAuditId) audit.clientAuditId = clientAuditId;
    if (meta) audit.meta = meta;
    await audit.save();
    return res.json({ msg: 'Audit submitted', audit });
  } catch (err) { console.error('audit submit error', err); return res.status(500).json({ msg: 'Server error' }); }
};

exports.list = async (req, res) => {
  try {
    const audits = await Audit.find({ user: req.user.id }).populate('template');
    res.json(audits);
  } catch (err) { console.error(err); res.status(500).json({ msg: 'Server error' }); }
};


exports.listByAdmin = async (req, res) => {
  try {
    // check role
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Access denied. Admins only.' });
    }

    // fetch all audits, populate both template and user
    const audits = await Audit.find()
      .populate('template')
      .populate('user', 'name email role'); // only include useful fields

    return res.json({ audits });
  } catch (err) {
    console.error('listByAdmin error:', err);
    return res.status(500).json({ msg: 'Server error' });
  }
};


// get single audit by id
exports.getById = async (req, res) => {
  try {
    const id = req.params.id;
    // protect against non-objectId values reaching Mongoose (eg. 'listbyadmin')
    if (!id || !require('mongoose').Types.ObjectId.isValid(String(id))) {
      return res.status(404).json({ msg: 'Audit not found' });
    }

    const audit = await Audit.findById(id).populate('template').populate('user', 'name email role');
    if (!audit) return res.status(404).json({ msg: 'Audit not found' });

    // allow admin to view any, others only their own
    if (req.user.role !== 'admin' && String(audit.user) !== String(req.user.id)) {
      return res.status(403).json({ msg: 'Access denied' });
    }

    return res.json({ audit });
  } catch (err) {
    console.error('getById error:', err);
    return res.status(500).json({ msg: 'Server error' });
  }
};

