const request = require('supertest');
const app = require('../app');
const mongoose = require('mongoose');
const Template = require('../models/tempates');
const User = require('../models/user');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

let token;
let userId;

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Template.deleteMany({});
  await User.deleteMany({});
  const hash = await bcrypt.hash('testpass', 10);
  const user = await User.create({ name: 'T', email: 't@example.com', password: hash });
  userId = user._id;
  token = jwt.sign({ id: userId, role: 'user' }, process.env.JWT_SECRET || 'secret');
});

afterAll(async () => {
  await Template.deleteMany({});
  await User.deleteMany({});
  await mongoose.disconnect();
});

test('save draft then publish with invalid weights should fail', async () => {
  // create template
  const createRes = await request(app).post('/api/templates').set('Authorization', `Bearer ${token}`).send({ title: 'T1', body: { sections: [] } });
  expect(createRes.statusCode).toBe(200);
  const id = createRes.body.temp._id || createRes.body.temp.id || createRes.body.temp._id;

  // save draft with scoring enabled but weights sum != 100
  await request(app).post(`/api/templates/${id}/save-draft`).set('Authorization', `Bearer ${token}`).send({ scoring: { enabled: true, weights: [{ id: 's1', type: 'section', weight: 30 }], threshold: 70 } });

  // try publish
  const pub = await request(app).post(`/api/templates/${id}/publish`).set('Authorization', `Bearer ${token}`).send();
  expect(pub.statusCode).toBe(400);
});

test('publish with valid weights succeeds', async () => {
  const createRes = await request(app).post('/api/templates').set('Authorization', `Bearer ${token}`).send({ title: 'T2', body: { sections: [{ id: 's1', questions: [] }] } });
  const id = createRes.body.temp._id;
  await request(app).post(`/api/templates/${id}/save-draft`).set('Authorization', `Bearer ${token}`).send({ scoring: { enabled: true, weights: [{ id: 's1', type: 'section', weight: 100 }], threshold: 50 }, criticalQuestions: [] });
  const pub = await request(app).post(`/api/templates/${id}/publish`).set('Authorization', `Bearer ${token}`).send();
  expect(pub.statusCode).toBe(200);
  expect(pub.body.temp.status).toBe('published');
});
