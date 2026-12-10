'use strict';

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

function toInt(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

const isProduction = process.env.NODE_ENV === 'production';
const allowDevLogin = process.env.ALLOW_DEV_LOGIN
  ? process.env.ALLOW_DEV_LOGIN === 'true'
  : !isProduction;

if (isProduction && allowDevLogin) {
  throw new Error('生产环境必须设置 ALLOW_DEV_LOGIN=false');
}

let jwtSecret = process.env.JWT_SECRET || '';
if (!jwtSecret) {
  if (isProduction) {
    throw new Error('生产环境必须设置 JWT_SECRET');
  }
  jwtSecret = 'local-dev-only-change-me';
}
if (
  isProduction &&
  (jwtSecret === 'local-dev-only-change-me' ||
    jwtSecret === 'replace-with-a-long-random-secret' ||
    jwtSecret.indexOf('replace-') === 0 ||
    jwtSecret.length < 32)
) {
  throw new Error('生产环境 JWT_SECRET 必须是至少 32 位的随机字符串');
}

const wxAppid = process.env.WX_APPID || '';
const wxSecret = process.env.WX_SECRET || '';
if (isProduction && (!wxAppid || !wxSecret)) {
  throw new Error('生产环境必须设置 WX_APPID 和 WX_SECRET');
}
if (
  isProduction &&
  (wxAppid.indexOf('wx000000') === 0 ||
    wxSecret.indexOf('replace-') === 0)
) {
  throw new Error('生产环境请填写真实的小程序 WX_APPID 和 WX_SECRET');
}

const publicBaseUrl = (process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, '');
if (isProduction && !/^https:\/\//i.test(publicBaseUrl)) {
  throw new Error('生产环境 PUBLIC_BASE_URL 必须是 HTTPS 地址');
}

if (
  isProduction &&
  (process.env.DB_PASSWORD || '').indexOf('replace-') === 0
) {
  throw new Error('生产环境请设置真实的 DB_PASSWORD');
}

module.exports = {
  env: process.env.NODE_ENV || 'development',
  isProduction,
  port: toInt(process.env.PORT, 3000),
  publicBaseUrl,
  jwtSecret,
  jwtTtlDays: toInt(process.env.JWT_TTL_DAYS, 30),
  allowDevLogin,
  wx: {
    appid: wxAppid,
    secret: wxSecret
  },
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: toInt(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || 'dive_app',
    password: process.env.DB_PASSWORD || 'DiveLog_2026@App',
    database: process.env.DB_NAME || 'dive_log',
    connectionLimit: toInt(process.env.DB_CONNECTION_LIMIT, 10)
  },
  cloudEnvId: process.env.CLOUD_ENV_ID || '',
  maxCertificateBytes: 8 * 1024 * 1024
};
