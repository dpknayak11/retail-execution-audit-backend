// app.js - main entry
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./db/db');

const app = express();
app.use(cors());
app.use(express.json());


// log middleware
app.use((req, res, next) => {
	const start = Date.now();
	res.on('finish', () => {
		const time = Date.now() - start;
		console.log(`[API] ${req.method} ${req.originalUrl} | Time: ${time}ms`);
	});
	next();
});

connectDB(); // db connect

// routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/templates', require('./routes/templates'));
app.use('/api/audit', require('./routes/audit'));

app.get('/', (req, res) => res.send('Audit API running 🚀'));

module.exports = app; // export for tests
