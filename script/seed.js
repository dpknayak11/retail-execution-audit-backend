// seed.js - create admin + sample template
require('dotenv').config();
const connectDB = require('../db/db');
const bcrypt = require('bcryptjs');
const User = require('../models/user');
const Template = require('../models/tempates');

(async () => {
  await connectDB();
  const hash = await bcrypt.hash(process.env.ADMIN_PASS || 'admin123', 10);
  await User.deleteMany({});
  await User.create({ name: 'Admin', email: process.env.ADMIN_EMAIL || 'admin@example.com', password: hash, role: 'admin' });
  await Template.deleteMany({});
  await Template.create({ title: 'Store Audit', body: { sections: [] }, status: 'published' });
  console.log('Seed done');
  process.exit();
})();
