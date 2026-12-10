'use strict';

const express = require('express');
const { asyncHandler } = require('../errors');
const { loginWithCode } = require('../auth');

const router = express.Router();

router.post(
  '/login',
  asyncHandler(async function (req, res) {
    const result = await loginWithCode((req.body || {}).code);
    res.json(result);
  })
);

module.exports = router;
