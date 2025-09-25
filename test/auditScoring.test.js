const request = require('supertest');
const app = require('../app');
const mongoose = require('mongoose');
const Template = require('../models/tempates');
const User = require('../models/user');
const Audit = require('../models/audit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

let token;
let userId;

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Template.deleteMany({});
  await User.deleteMany({});
  await Audit.deleteMany({});
  const hash = await bcrypt.hash('testpass', 10);
  const user = await User.create({ name: 'A', email: 'a@example.com', password: hash });
  userId = user._id;
  token = jwt.sign({ id: userId, role: 'user' }, process.env.JWT_SECRET || 'secret');
});

afterAll(async () => {
  await Template.deleteMany({});
  await Audit.deleteMany({});
  await User.deleteMany({});
  await mongoose.disconnect();
});

test('audit scoring computes weighted score and critical fail', async () => {
  const temp = await Template.create({ title: 'Scoring', body: { sections: [{ id: 's1', questions: [{ id: 'q1', points: 1 }, { id: 'q2', points: 1 }] }, { id: 's2', questions: [{ id: 'q3', points: 1 }] }] }, scoring: { enabled: true, weights: [{ id: 's1', type: 'section', weight: 60 }, { id: 's2', type: 'section', weight: 40 }], threshold: 70 }, criticalQuestions: ['q3'], status: 'published' });

  // response where q1 true, q2 true, q3 false -> critical fail
  const resp1 = { q1: true, q2: true, q3: false };
  const sub1 = await request(app).post('/api/audit/submit').set('Authorization', `Bearer ${token}`).send({ templateId: temp._id, response: resp1 });
  expect(sub1.statusCode).toBe(200);
  expect(sub1.body.audit.passed).toBe(false); // because critical q3 false

  // response where q1 true, q2 true, q3 true -> should pass if score >= threshold
  const resp2 = { q1: true, q2: true, q3: true };
  const sub2 = await request(app).post('/api/audit/submit').set('Authorization', `Bearer ${token}`).send({ templateId: temp._id, response: resp2 });
  expect(sub2.statusCode).toBe(200);
  expect(sub2.body.audit.passed).toBe(true);
});
