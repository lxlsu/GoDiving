'use strict';

const express = require('express');
const { pool } = require('../db');
const { ApiError, asyncHandler } = require('../errors');
const { requireAuth } = require('../auth');
const {
  validateLogInput,
  parseId,
  parsePagination
} = require('../validate');

const router = express.Router();

router.use(requireAuth);

function mapLog(row) {
  return {
    id: Number(row.id),
    location: row.location,
    diveTime: row.dive_time,
    bottleCount: Number(row.bottle_count),
    notes: row.notes || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function findLog(userId, id) {
  const [rows] = await pool.execute(
    'SELECT id, location, dive_time, bottle_count, notes, created_at, updated_at ' +
      'FROM dive_logs WHERE id = ? AND user_id = ? LIMIT 1',
    [id, userId]
  );
  return rows[0] || null;
}

router.get(
  '/',
  asyncHandler(async function (req, res) {
    const pagination = parsePagination(req.query);
    const [rows] = await pool.query(
      'SELECT id, location, dive_time, bottle_count, notes, created_at, updated_at ' +
        'FROM dive_logs WHERE user_id = ? ' +
        'ORDER BY dive_time DESC, id DESC LIMIT ? OFFSET ?',
      [req.userId, pagination.pageSize, pagination.offset]
    );

    const [countRows] = await pool.execute(
      'SELECT COUNT(*) AS total FROM dive_logs WHERE user_id = ?',
      [req.userId]
    );

    res.json({
      items: rows.map(mapLog),
      total: Number(countRows[0].total) || 0,
      page: pagination.page,
      pageSize: pagination.pageSize
    });
  })
);

router.get(
  '/stats',
  asyncHandler(async function (req, res) {
    const [rows] = await pool.execute(
      'SELECT COUNT(*) AS totalDives, ' +
        'COALESCE(SUM(bottle_count), 0) AS totalBottles, ' +
        'COUNT(DISTINCT location) AS totalLocations, ' +
        'MAX(dive_time) AS lastDiveTime, ' +
        'COALESCE(SUM(YEAR(dive_time) = YEAR(CURDATE())), 0) AS yearDives ' +
        'FROM dive_logs WHERE user_id = ?',
      [req.userId]
    );

    const row = rows[0] || {};
    res.json({
      totalDives: Number(row.totalDives) || 0,
      totalBottles: Number(row.totalBottles) || 0,
      totalLocations: Number(row.totalLocations) || 0,
      lastDiveTime: row.lastDiveTime || null,
      yearDives: Number(row.yearDives) || 0
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async function (req, res) {
    const id = parseId(req.params.id);
    const row = await findLog(req.userId, id);
    if (!row) {
      throw new ApiError(404, 'DIVE_LOG_NOT_FOUND', '这条潜水记录不存在');
    }
    res.json({ item: mapLog(row) });
  })
);

router.post(
  '/',
  asyncHandler(async function (req, res) {
    const input = validateLogInput(req.body);
    const [result] = await pool.execute(
      'INSERT INTO dive_logs (user_id, location, dive_time, bottle_count, notes) ' +
        'VALUES (?, ?, ?, ?, ?)',
      [
        req.userId,
        input.location,
        input.diveTime,
        input.bottleCount,
        input.notes
      ]
    );

    const row = await findLog(req.userId, result.insertId);
    res.status(201).json({ item: mapLog(row) });
  })
);

router.put(
  '/:id',
  asyncHandler(async function (req, res) {
    const id = parseId(req.params.id);
    const existing = await findLog(req.userId, id);
    if (!existing) {
      throw new ApiError(404, 'DIVE_LOG_NOT_FOUND', '这条潜水记录不存在');
    }

    const input = validateLogInput(req.body);
    await pool.execute(
      'UPDATE dive_logs SET location = ?, dive_time = ?, bottle_count = ?, notes = ? ' +
        'WHERE id = ? AND user_id = ?',
      [
        input.location,
        input.diveTime,
        input.bottleCount,
        input.notes,
        id,
        req.userId
      ]
    );

    const row = await findLog(req.userId, id);
    res.json({ item: mapLog(row) });
  })
);

router.delete(
  '/:id',
  asyncHandler(async function (req, res) {
    const id = parseId(req.params.id);
    const [result] = await pool.execute(
      'DELETE FROM dive_logs WHERE id = ? AND user_id = ?',
      [id, req.userId]
    );

    if (!result.affectedRows) {
      throw new ApiError(404, 'DIVE_LOG_NOT_FOUND', '这条潜水记录不存在');
    }

    res.json({ ok: true, deletedId: id });
  })
);

module.exports = router;
