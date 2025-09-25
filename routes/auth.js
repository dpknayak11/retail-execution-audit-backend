// auth.js - auth routes
const express = require('express');
const router = express.Router();
const { register, login } = require('../controller/auth');

router.post('/register', register); // signup
router.post('/login', login); // login

module.exports = router;
