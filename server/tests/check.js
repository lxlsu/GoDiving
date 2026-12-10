'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const {
  normalizeDiveTime,
  validateLogInput,
  parseId,
  parsePagination
} = require('../src/validate');
const { createToken, verifyToken } = require('../src/auth');
const { closeDatabase } = require('../src/db');

function expectApiError(fn, code) {
  try {
    fn();
    assert.fail('Expected ApiError ' + code);
  } catch (error) {
    assert.strictEqual(error.code, code);
  }
}

function checkJsonFiles() {
  const root = path.join(__dirname, '..', '..');
  const files = [
    'project.config.json',
    'miniprogram/app.json',
    'miniprogram/sitemap.json',
    'miniprogram/pages/index/index.json',
    'miniprogram/pages/log-edit/log-edit.json',
    'miniprogram/pages/log-detail/log-detail.json',
    'miniprogram/pages/certificate/certificate.json'
  ];

  files.forEach(function (file) {
    JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
  });
}

async function main() {
  assert.strictEqual(
    normalizeDiveTime('2026-12-01 09:30'),
    '2026-12-01 09:30:00'
  );
  assert.strictEqual(
    normalizeDiveTime('2026-12-01T09:30:45'),
    '2026-12-01 09:30:45'
  );
  expectApiError(function () {
    normalizeDiveTime('2026-02-30 10:00');
  }, 'INVALID_DIVE_TIME');
  expectApiError(function () {
    normalizeDiveTime('2026/12/01 09:30');
  }, 'INVALID_DIVE_TIME');

  const input = validateLogInput({
    location: '  菲律宾 · 图巴塔哈  ',
    diveTime: '2026-11-18 09:30:00',
    bottleCount: 2,
    notes: '  能见度很好  '
  });
  assert.deepStrictEqual(input, {
    location: '菲律宾 · 图巴塔哈',
    diveTime: '2026-11-18 09:30:00',
    bottleCount: 2,
    notes: '能见度很好'
  });

  expectApiError(function () {
    validateLogInput({
      location: '',
      diveTime: '2026-11-18 09:30:00',
      bottleCount: 2
    });
  }, 'INVALID_LOCATION');

  expectApiError(function () {
    validateLogInput({
      location: '薄荷岛',
      diveTime: '2026-11-18 09:30:00',
      bottleCount: 0
    });
  }, 'INVALID_BOTTLE_COUNT');

  assert.deepStrictEqual(parsePagination({ page: '2', pageSize: '1000' }), {
    page: 2,
    pageSize: 100,
    offset: 100
  });
  expectApiError(function () {
    parseId('abc');
  }, 'INVALID_ID');

  const token = createToken(42);
  const payload = verifyToken(token);
  assert.strictEqual(payload.uid, 42);
  assert.strictEqual(verifyToken(token + 'x'), null);
  assert.strictEqual(verifyToken('not-a-token'), null);

  checkJsonFiles();

  await closeDatabase();
  console.log('✓ backend validation and token checks passed');
}

main().catch(function (error) {
  console.error(error);
  closeDatabase().finally(function () {
    process.exit(1);
  });
});
