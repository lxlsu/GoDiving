'use strict';

const express = require('express');
const cors = require('cors');
const config = require('./config');
const { pingDatabase } = require('./db');
const {
  asyncHandler,
  notFoundHandler,
  errorHandler
} = require('./errors');

const authRoutes = require('./routes/auth');
const logRoutes = require('./routes/logs');
const certificateRoutes = require('./routes/certificate');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(cors());
app.use(express.json({ limit: '300kb' }));
app.use(express.urlencoded({ extended: false, limit: '300kb' }));

app.use(function (req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  if (req.path.indexOf('/api/') === 0) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});

app.get('/', function (req, res) {
  res.json({
    service: 'dive-log-api',
    name: '潜水日志',
    health: '/api/health'
  });
});

app.get(
  '/api/health',
  asyncHandler(async function (req, res) {
    try {
      await pingDatabase();
      res.json({
        ok: true,
        service: 'dive-log-api',
        database: 'up',
        time: new Date().toISOString()
      });
    } catch (error) {
      res.status(503).json({
        ok: false,
        service: 'dive-log-api',
        database: 'down',
        message: 'MySQL 尚未连接',
        time: new Date().toISOString()
      });
    }
  })
);

app.use('/api/auth', authRoutes);
app.use('/api/dive-logs', logRoutes);
app.use('/api/certificate', certificateRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = {
  app,
  config
};
