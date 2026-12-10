'use strict';

/**
 * 无 MySQL 的接口冒烟测试：
 * 用内存数据替代连接池，验证鉴权、潜水日志 CRUD、统计与潜水证二进制读写。
 */

const assert = require('assert');
const http = require('http');
const { URL } = require('url');

const db = require('../src/db');
const { pool } = db;

const state = {
  users: new Map(),
  logs: new Map(),
  certificates: new Map(),
  nextUserId: 1,
  nextLogId: 1
};

function stamp() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function publicUser(user) {
  return { id: user.id, nickname: user.nickname };
}

function statsFor(userId) {
  const logs = Array.from(state.logs.values()).filter(function (log) {
    return log.user_id === userId;
  });
  const year = new Date().getFullYear();
  return {
    totalDives: logs.length,
    totalBottles: logs.reduce(function (sum, log) {
      return sum + log.bottle_count;
    }, 0),
    totalLocations: new Set(logs.map(function (log) {
      return log.location;
    })).size,
    lastDiveTime: logs.reduce(function (max, log) {
      return !max || log.dive_time > max ? log.dive_time : max;
    }, null),
    yearDives: logs.filter(function (log) {
      return Number(log.dive_time.slice(0, 4)) === year;
    }).length
  };
}

function dispatch(rawSql, params) {
  const sql = String(rawSql).replace(/\s+/g, ' ').trim();
  const values = params || [];

  if (sql.indexOf('INSERT INTO users (openid)') === 0) {
    let user = null;
    state.users.forEach(function (candidate) {
      if (candidate.openid === values[0]) {
        user = candidate;
      }
    });
    if (!user) {
      user = {
        id: state.nextUserId++,
        openid: values[0],
        nickname: '潜水员'
      };
      state.users.set(user.id, user);
    }
    return { insertId: user.id, affectedRows: 1 };
  }

  if (sql.indexOf('SELECT id, nickname FROM users WHERE id = ?') === 0) {
    const user = state.users.get(Number(values[0]));
    return user ? [publicUser(user)] : [];
  }

  if (
    sql.indexOf(
      'SELECT id, location, dive_time, bottle_count, notes, created_at, updated_at FROM dive_logs WHERE id = ? AND user_id = ?'
    ) === 0
  ) {
    const log = state.logs.get(Number(values[0]));
    return log && log.user_id === Number(values[1]) ? [log] : [];
  }

  if (
    sql.indexOf(
      'SELECT id, location, dive_time, bottle_count, notes, created_at, updated_at FROM dive_logs WHERE user_id = ? ORDER BY'
    ) === 0
  ) {
    const userId = Number(values[0]);
    const pageSize = Number(values[1]);
    const offset = Number(values[2]);
    const rows = Array.from(state.logs.values())
      .filter(function (log) {
        return log.user_id === userId;
      })
      .sort(function (a, b) {
        if (a.dive_time === b.dive_time) {
          return b.id - a.id;
        }
        return a.dive_time < b.dive_time ? 1 : -1;
      })
      .slice(offset, offset + pageSize);
    return rows;
  }

  if (sql.indexOf('SELECT COUNT(*) AS total FROM dive_logs') === 0) {
    const userId = Number(values[0]);
    const total = Array.from(state.logs.values()).filter(function (log) {
      return log.user_id === userId;
    }).length;
    return [{ total: total }];
  }

  if (sql.indexOf('SELECT COUNT(*) AS totalDives') === 0) {
    return [statsFor(Number(values[0]))];
  }

  if (sql.indexOf('INSERT INTO dive_logs') === 0) {
    const id = state.nextLogId++;
    const now = stamp();
    const log = {
      id: id,
      user_id: Number(values[0]),
      location: values[1],
      dive_time: values[2],
      bottle_count: Number(values[3]),
      notes: values[4],
      created_at: now,
      updated_at: now
    };
    state.logs.set(id, log);
    return { insertId: id, affectedRows: 1 };
  }

  if (sql.indexOf('UPDATE dive_logs SET location = ?') === 0) {
    const id = Number(values[4]);
    const userId = Number(values[5]);
    const log = state.logs.get(id);
    if (!log || log.user_id !== userId) {
      return { affectedRows: 0 };
    }
    log.location = values[0];
    log.dive_time = values[1];
    log.bottle_count = Number(values[2]);
    log.notes = values[3];
    log.updated_at = stamp();
    return { affectedRows: 1 };
  }

  if (sql.indexOf('DELETE FROM dive_logs WHERE id = ?') === 0) {
    const id = Number(values[0]);
    const userId = Number(values[1]);
    const log = state.logs.get(id);
    if (!log || log.user_id !== userId) {
      return { affectedRows: 0 };
    }
    state.logs.delete(id);
    return { affectedRows: 1 };
  }

  if (sql.indexOf('INSERT INTO dive_certificates') === 0) {
    const isCloud = sql.indexOf('VALUES (?, NULL') > -1;
    state.certificates.set(Number(values[0]), {
      user_id: Number(values[0]),
      image_data: isCloud ? null : values[1],
      mime_type: isCloud ? values[1] : values[2],
      file_size: isCloud ? values[2] : values[3],
      original_name: isCloud ? values[3] : values[4],
      cloud_file_id: isCloud ? values[4] : values[5] || '',
      updated_at: stamp()
    });
    return { insertId: 1, affectedRows: 1 };
  }

  if (
    sql.indexOf(
      'SELECT mime_type, file_size, original_name, cloud_file_id'
    ) === 0
  ) {
    const row = state.certificates.get(Number(values[0]));
    return row
      ? [
          {
            mime_type: row.mime_type,
            file_size: row.file_size,
            original_name: row.original_name,
            cloud_file_id: row.cloud_file_id || '',
            has_image: Boolean(row.image_data),
            updated_at: row.updated_at
          }
        ]
      : [];
  }

  if (sql.indexOf('SELECT cloud_file_id FROM dive_certificates') === 0) {
    const row = state.certificates.get(Number(values[0]));
    return row ? [{ cloud_file_id: row.cloud_file_id || '' }] : [];
  }

  if (
    sql.indexOf(
      'SELECT image_data, mime_type, file_size FROM dive_certificates'
    ) === 0
  ) {
    const row = state.certificates.get(Number(values[0]));
    return row
      ? [
          {
            image_data: row.image_data,
            mime_type: row.mime_type,
            file_size: row.file_size
          }
        ]
      : [];
  }

  if (sql.indexOf('DELETE FROM dive_certificates') === 0) {
    state.certificates.delete(Number(values[0]));
    return { affectedRows: 1 };
  }

  throw new Error('Unhandled test SQL: ' + sql);
}

pool.execute = function (sql, params) {
  return Promise.resolve([dispatch(sql, params)]);
};

pool.query = function (sql, params) {
  return Promise.resolve([dispatch(sql, params)]);
};

const { app } = require('../src/app');

let server;
let port;

function request(method, path, options) {
  options = options || {};
  return new Promise(function (resolve, reject) {
    const body = options.buffer || null;
    const headers = Object.assign({}, options.headers || {});
    if (body) {
      headers['Content-Length'] = body.length;
    }

    const req = http.request(
      {
        host: '127.0.0.1',
        port: port,
        path: path,
        method: method,
        headers: headers
      },
      function (res) {
        const chunks = [];
        res.on('data', function (chunk) {
          chunks.push(chunk);
        });
        res.on('end', function () {
          const buffer = Buffer.concat(chunks);
          let json = null;
          const contentType = res.headers['content-type'] || '';
          if (contentType.indexOf('application/json') > -1) {
            try {
              json = JSON.parse(buffer.toString('utf8'));
            } catch (error) {
              json = null;
            }
          }
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: json,
            buffer: buffer
          });
        });
      }
    );

    req.on('error', reject);
    if (body) {
      req.write(body);
    }
    req.end();
  });
}

function jsonRequest(method, path, payload, token) {
  const headers = {
    'Content-Type': 'application/json'
  };
  if (token) {
    headers.Authorization = 'Bearer ' + token;
  }
  return request(method, path, {
    headers: headers,
    buffer: payload ? Buffer.from(JSON.stringify(payload)) : null
  });
}

function uploadPng(path, buffer, token) {
  const boundary = '----DiveLogTestBoundary' + Date.now();
  const prefix = Buffer.from(
    '--' +
      boundary +
      '\r\n' +
      'Content-Disposition: form-data; name="photo"; filename="certificate.png"\r\n' +
      'Content-Type: image/png\r\n\r\n'
  );
  const suffix = Buffer.from('\r\n--' + boundary + '--\r\n');
  return request('POST', path, {
    headers: {
      'Content-Type': 'multipart/form-data; boundary=' + boundary,
      Authorization: 'Bearer ' + token
    },
    buffer: Buffer.concat([prefix, buffer, suffix])
  });
}

async function main() {
  server = app.listen(0, '127.0.0.1');
  await new Promise(function (resolve) {
    server.once('listening', resolve);
  });
  port = server.address().port;

  const unauthorized = await jsonRequest('GET', '/api/dive-logs');
  assert.strictEqual(unauthorized.status, 401);

  const login = await jsonRequest('POST', '/api/auth/login', {
    code: 'dev:test-diver'
  });
  assert.strictEqual(login.status, 200);
  const token = login.body.token;
  assert.ok(token);

  let response = await jsonRequest('GET', '/api/dive-logs', null, token);
  assert.strictEqual(response.status, 200);
  assert.deepStrictEqual(response.body.items, []);
  assert.strictEqual(response.body.total, 0);

  response = await jsonRequest(
    'POST',
    '/api/dive-logs',
    {
      location: '菲律宾 · 图巴塔哈',
      diveTime: '2026-11-18 09:30:00',
      bottleCount: 2,
      notes: '能见度很好'
    },
    token
  );
  assert.strictEqual(response.status, 201);
  const firstId = response.body.item.id;

  response = await jsonRequest(
    'POST',
    '/api/dive-logs',
    {
      location: '薄荷岛 · 巴里卡萨',
      diveTime: '2026-11-19 10:15:00',
      bottleCount: 3
    },
    token
  );
  assert.strictEqual(response.status, 201);
  const secondId = response.body.item.id;

  response = await jsonRequest('GET', '/api/dive-logs/stats', null, token);
  assert.deepStrictEqual(
    {
      totalDives: response.body.totalDives,
      totalBottles: response.body.totalBottles,
      totalLocations: response.body.totalLocations
    },
    { totalDives: 2, totalBottles: 5, totalLocations: 2 }
  );

  response = await jsonRequest(
    'PUT',
    '/api/dive-logs/' + firstId,
    {
      location: '菲律宾 · 图巴塔哈',
      diveTime: '2026-11-18 09:30:00',
      bottleCount: 4,
      notes: '修正瓶数'
    },
    token
  );
  assert.strictEqual(response.status, 200);
  assert.strictEqual(response.body.item.bottleCount, 4);

  response = await jsonRequest(
    'GET',
    '/api/dive-logs/' + firstId,
    null,
    token
  );
  assert.strictEqual(response.body.item.notes, '修正瓶数');

  response = await jsonRequest('GET', '/api/dive-logs/stats', null, token);
  assert.strictEqual(response.body.totalBottles, 7);

  response = await jsonRequest(
    'POST',
    '/api/dive-logs',
    {
      location: '错误记录',
      diveTime: '2026-11-18 09:30:00',
      bottleCount: 0
    },
    token
  );
  assert.strictEqual(response.status, 400);
  assert.strictEqual(response.body.error.code, 'INVALID_BOTTLE_COUNT');

  response = await jsonRequest('GET', '/api/certificate', null, token);
  assert.strictEqual(response.status, 200);
  assert.strictEqual(response.body.certificate, null);

  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64'
  );

  response = await uploadPng('/api/certificate', png, token);
  assert.strictEqual(response.status, 201);
  assert.ok(response.body.certificate.imageUrl.indexOf('token=') > -1);

  const imageUrl = new URL(response.body.certificate.imageUrl);
  response = await request('GET', imageUrl.pathname + imageUrl.search);
  assert.strictEqual(response.status, 200);
  assert.strictEqual(response.headers['content-type'], 'image/png');
  assert.ok(response.buffer.equals(png));

  response = await request('GET', '/api/certificate/photo');
  assert.strictEqual(response.status, 401);

  response = await jsonRequest('GET', '/api/certificate', null, token);
  assert.ok(response.body.certificate.updatedAt);
  assert.ok(response.body.certificate.imageUrl.indexOf('token=') > -1);

  const cloudFileId =
    'cloud://cloud1-d6g4d7apoc8f9db91.bucket/certificates/test.jpg';
  response = await jsonRequest(
    'POST',
    '/api/certificate/cloud',
    {
      fileId: cloudFileId,
      mimeType: 'image/jpeg',
      fileSize: 1234,
      originalName: 'test.jpg'
    },
    token
  );
  assert.strictEqual(response.status, 201);
  assert.strictEqual(response.body.certificate.storage, 'cloud');
  assert.strictEqual(response.body.certificate.fileId, cloudFileId);

  response = await jsonRequest('GET', '/api/certificate', null, token);
  assert.strictEqual(response.body.certificate.storage, 'cloud');
  assert.strictEqual(response.body.certificate.fileId, cloudFileId);

  response = await request('GET', '/api/certificate/photo', {
    headers: { Authorization: 'Bearer ' + token }
  });
  assert.strictEqual(response.status, 404);

  response = await request('DELETE', '/api/certificate', {
    headers: { Authorization: 'Bearer ' + token }
  });
  assert.strictEqual(response.status, 200);
  assert.strictEqual(response.body.fileId, cloudFileId);

  response = await jsonRequest('GET', '/api/certificate', null, token);
  assert.strictEqual(response.body.certificate, null);

  response = await jsonRequest(
    'DELETE',
    '/api/dive-logs/' + secondId,
    null,
    token
  );
  assert.strictEqual(response.status, 200);

  response = await jsonRequest('GET', '/api/dive-logs', null, token);
  assert.strictEqual(response.body.total, 1);
  assert.strictEqual(response.body.items[0].id, firstId);

  response = await jsonRequest('GET', '/api/certificate', null, token + 'x');
  assert.strictEqual(response.status, 401);

  console.log('✓ API smoke test passed (mock MySQL)');
}

main()
  .then(function () {
    return new Promise(function (resolve) {
      server.close(resolve);
    });
  })
  .then(function () {
    return db.closeDatabase();
  })
  .catch(function (error) {
    console.error(error);
    if (server) {
      server.close();
    }
    db.closeDatabase().finally(function () {
      process.exit(1);
    });
  });
