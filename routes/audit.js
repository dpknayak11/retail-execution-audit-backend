// audit.js - audit routes
const express = require("express");
const router = express.Router();
const { submit, list, listByAdmin, getById } = require("../controller/audit");
const auth = require("../middleware/auth");

router.post("/submit", auth, submit); // submit audit
router.get("/", auth, list); // get audits

// static admin list route must be registered before the dynamic /:id route
router.get("/listbyadmin", auth, listByAdmin); // get audits

router.get("/:id", auth, getById); // get single audit

module.exports = router;
