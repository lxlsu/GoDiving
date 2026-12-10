'use strict';

const crypto = require('crypto');
const https = require('https');
const config = require('./config');
const { ApiError } = require('./errors');
const { pool } = require('./db');

function base64UrlEncode(value) {
  return Buffer.from(value)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(value) {
  let normalized = String(value).replace(/-/g, '+').replace(/_/g, '/');
  while (normalized.length % 4 !== 0) {
    normalized += '=';
  }
  return Buffer.from(normalized, 'base64');
}

function sign(value) {
  return crypto
    .createHmac('sha256', config.jwtSecret)
    .update(value)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function createToken(userId) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    uid: Number(userId),
    iat: now,
    exp: now + config.jwtTtlDays * 24 * 60 * 60
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  return encoded + '.' + sign(encoded);
}

function verifyToken(token) {
  if (typeof token !== 'string') {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }

  const expected = Buffer.from(sign(parts[0]));
  const actual = Buffer.from(parts[1]);
  if (
    expected.length !== actual.length ||
    !crypto.timingSafeEqual(expected, actual)
  ) {
    return null;
  }

  let payload;
  try {
    payload = JSON.parse(base64UrlDecode(parts[0]).toString('utf8'));
  } catch (error) {
    return null;
  }

  if (
    !payload ||
    !Number.isInteger(payload.uid) ||
    !payload.exp ||
    payload.exp < Math.floor(Date.now() / 1000)
  ) {
    return null;
  }

  return payload;
}

function extractToken(req) {
  const header = req.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (match) {
    return match[1].trim();
  }

  const pathOnly = req.originalUrl.split('?')[0];
  if (
    req.method === 'GET' &&
    pathOnly === '/api/certificate/photo' &&
    typeof req.query.token === 'string'
  ) {
    return req.query.token;
  }

  return '';
}

function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    next(new ApiError(401, 'UNAUTHORIZED', '请先登录'));
    return;
  }

  const payload = verifyToken(token);
  if (!payload) {
    next(new ApiError(401, 'TOKEN_EXPIRED', '登录状态已过期，请重试'));
    return;
  }

  req.userId = payload.uid;
  req.authToken = token;
  next();
}

function requestWxSession(code) {
  const url =
    'https://api.weixin.qq.com/sns/jscode2session' +
    '?appid=' +
    encodeURIComponent(config.wx.appid) +
    '&secret=' +
    encodeURIComponent(config.wx.secret) +
    '&js_code=' +
    encodeURIComponent(code) +
    '&grant_type=authorization_code';

  return new Promise(function (resolve, reject) {
    const req = https.get(url, { timeout: 8000 }, function (response) {
      const chunks = [];
      response.on('data', function (chunk) {
        chunks.push(chunk);
      });
      response.on('end', function () {
        if (response.statusCode !== 200) {
          reject(
            new ApiError(502, 'WX_SESSION_FAILED', '微信登录服务暂时不可用')
          );
          return;
        }

        let data;
        try {
          data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch (error) {
          reject(
            new ApiError(502, 'WX_SESSION_FAILED', '微信登录返回了异常数据')
          );
          return;
        }

        if (data.errcode) {
          console.error(
            '[dive-log] jscode2session error:',
            data.errcode,
            data.errmsg
          );
          reject(
            new ApiError(401, 'WX_CODE_INVALID', '微信登录凭证无效，请重新进入小程序')
          );
          return;
        }

        if (!data.openid) {
          reject(new ApiError(502, 'WX_NO_OPENID', '微信登录未返回用户标识'));
          return;
        }

        resolve(data);
      });
    });

    req.on('timeout', function () {
      req.destroy(new Error('微信登录请求超时'));
    });
    req.on('error', function (error) {
      console.error('[dive-log] wx login request failed:', error.message);
      reject(
        new ApiError(502, 'WX_UNAVAILABLE', '无法连接微信登录服务，请稍后重试')
      );
    });
  });
}

async function resolveOpenid(code) {
  if (typeof code !== 'string' || !code.trim()) {
    throw new ApiError(400, 'INVALID_CODE', '缺少微信登录凭证');
  }

  const trimmed = code.trim();
  if (config.allowDevLogin && trimmed.indexOf('dev:') === 0) {
    const devId = trimmed.slice(4);
    if (!/^[A-Za-z0-9._:-]{1,96}$/.test(devId)) {
      throw new ApiError(400, 'INVALID_DEV_ID', '开发测试账号格式不正确');
    }
    return 'dev:' + devId;
  }

  if (!config.wx.appid || !config.wx.secret) {
    throw new ApiError(
      503,
      'WX_NOT_CONFIGURED',
      '后端尚未配置微信 AppID/Secret，本地开发可开启 ALLOW_DEV_LOGIN'
    );
  }

  const session = await requestWxSession(trimmed);
  return session.openid;
}

async function loginWithCode(code) {
  const openid = await resolveOpenid(code);

  const [result] = await pool.execute(
    'INSERT INTO users (openid) VALUES (?) ' +
      'ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)',
    [openid]
  );

  const userId = result.insertId;
  const [rows] = await pool.execute(
    'SELECT id, nickname FROM users WHERE id = ? LIMIT 1',
    [userId]
  );

  if (!rows.length) {
    throw new ApiError(500, 'USER_CREATE_FAILED', '创建用户失败');
  }

  return {
    token: createToken(userId),
    user: {
      id: Number(rows[0].id),
      nickname: rows[0].nickname
    }
  };
}

module.exports = {
  createToken,
  verifyToken,
  requireAuth,
  loginWithCode
};
