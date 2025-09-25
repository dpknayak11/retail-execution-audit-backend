const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const ctrl = require('../controller/template');

router.post('/', auth, ctrl.create); // create
router.get('/', auth, ctrl.list); // list
router.post('/:id/save-draft', auth, ctrl.saveDraft); // save draft
router.post('/:id/publish', auth, ctrl.publish); // publish

module.exports = router;
