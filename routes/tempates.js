// tempates.js - template routes
const express = require('express');
const router = express.Router();
const { create, list, publish } = require('../controller/template');
const auth = require('../middleware/auth');

router.post('/', auth, create); // create template
router.get('/', auth, list); // list templates
router.put('/:id/publish', auth, publish); // publish template

module.exports = router;
