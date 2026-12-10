'use strict';

const path = require('path');
const express = require('express');
const multer = require('multer');
const config = require('../config');
const { pool } = require('../db');
const { ApiError, asyncHandler } = require('../errors');
const { requireAuth } = require('../auth');

const router = express.Router();

const EXTENSION_MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp'
};

const MIME_EXTENSION = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.maxCertificateBytes,
    files: 1,
    fields: 4
  },
  fileFilter: function (req, file, callback) {
    const originalName = file.originalname || '';
    let extension = path.extname(originalName).toLowerCase();
    let mimeType = EXTENSION_MIME[extension];

    if (!mimeType && MIME_EXTENSION[file.mimetype]) {
      mimeType = file.mimetype;
      extension = MIME_EXTENSION[mimeType];
    }

    if (!mimeType) {
      callback(
        new ApiError(
          400,
          'INVALID_IMAGE_TYPE',
          '只支持 JPG、PNG 或 WebP 格式的潜水证照片'
        )
      );
      return;
    }

    callback(null, true);
  }
});

function uploadSinglePhoto(req, res, next) {
  upload.single('photo')(req, res, function (error) {
    if (error) {
      next(error);
      return;
    }
    next();
  });
}

function sniffImageMime(buffer) {
  if (!buffer || buffer.length < 12) {
    return '';
  }
  if (
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
    buffer.slice(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return '';
}

function absoluteBaseUrl(req) {
  if (config.publicBaseUrl) {
    return config.publicBaseUrl;
  }
  return req.protocol + '://' + req.get('host');
}

function certificateResponse(row, req) {
  if (!row) {
    return null;
  }

  if (row.cloud_file_id) {
    return {
      storage: 'cloud',
      fileId: row.cloud_file_id,
      mimeType: row.mime_type,
      fileSize: Number(row.file_size) || 0,
      updatedAt: row.updated_at
    };
  }

  if (!row.has_image) {
    return null;
  }

  const version = encodeURIComponent(row.updated_at || String(Date.now()));
  const token = encodeURIComponent(req.authToken || '');
  return {
    storage: 'blob',
    imageUrl:
      absoluteBaseUrl(req) +
      '/api/certificate/photo?token=' +
      token +
      '&v=' +
      version,
    mimeType: row.mime_type,
    fileSize: Number(row.file_size) || 0,
    updatedAt: row.updated_at
  };
}

function sanitizeName(value) {
  return String(value || '')
    .slice(0, 200)
    .replace(/[\u0000-\u001f]/g, '');
}

function validateCloudCertificate(body) {
  const input = body || {};
  const fileId = typeof input.fileId === 'string' ? input.fileId.trim() : '';
  const mimeType =
    typeof input.mimeType === 'string' ? input.mimeType.trim() : '';
  const fileSize = Number(input.fileSize);

  if (!fileId || fileId.indexOf('cloud://') !== 0) {
    throw new ApiError(400, 'INVALID_FILE_ID', '云存储文件地址不正确');
  }
  if (fileId.length > 500) {
    throw new ApiError(400, 'INVALID_FILE_ID', '云存储文件地址过长');
  }
  if (
    config.cloudEnvId &&
    fileId.indexOf('cloud://' + config.cloudEnvId) !== 0
  ) {
    throw new ApiError(400, 'INVALID_FILE_ID', '云存储环境不匹配');
  }
  if (!MIME_EXTENSION[mimeType]) {
    throw new ApiError(400, 'INVALID_IMAGE_TYPE', '不支持的图片格式');
  }
  if (
    !Number.isInteger(fileSize) ||
    fileSize < 0 ||
    fileSize > config.maxCertificateBytes
  ) {
    throw new ApiError(400, 'INVALID_FILE_SIZE', '照片大小超出限制');
  }

  return {
    fileId: fileId,
    mimeType: mimeType,
    fileSize: fileSize,
    originalName: sanitizeName(input.originalName)
  };
}

const CERTIFICATE_META_SQL =
  'SELECT mime_type, file_size, original_name, cloud_file_id, ' +
  '(image_data IS NOT NULL) AS has_image, updated_at ' +
  'FROM dive_certificates WHERE user_id = ? LIMIT 1';

router.use(requireAuth);

router.get(
  '/photo',
  asyncHandler(async function (req, res) {
    const [rows] = await pool.execute(
      'SELECT image_data, mime_type, file_size FROM dive_certificates ' +
        'WHERE user_id = ? LIMIT 1',
      [req.userId]
    );

    if (!rows.length || !rows[0].image_data) {
      throw new ApiError(404, 'CERTIFICATE_NOT_FOUND', '还没有上传潜水证照片');
    }

    const row = rows[0];
    res.setHeader('Content-Type', row.mime_type || 'application/octet-stream');
    res.setHeader('Content-Length', row.image_data.length);
    res.setHeader('Content-Disposition', 'inline; filename="dive-certificate"');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(row.image_data);
  })
);

router.get(
  '/',
  asyncHandler(async function (req, res) {
    const [rows] = await pool.execute(CERTIFICATE_META_SQL, [req.userId]);
    res.json({
      certificate: rows.length ? certificateResponse(rows[0], req) : null
    });
  })
);

// 正式环境：小程序先把文件上传到微信云存储，再把 fileID 存进 MySQL。
router.post(
  '/cloud',
  asyncHandler(async function (req, res) {
    const input = validateCloudCertificate(req.body);

    await pool.execute(
      'INSERT INTO dive_certificates ' +
        '(user_id, image_data, mime_type, file_size, original_name, cloud_file_id) ' +
        'VALUES (?, NULL, ?, ?, ?, ?) AS incoming ' +
        'ON DUPLICATE KEY UPDATE ' +
        'image_data = NULL, ' +
        'mime_type = incoming.mime_type, ' +
        'file_size = incoming.file_size, ' +
        'original_name = incoming.original_name, ' +
        'cloud_file_id = incoming.cloud_file_id',
      [
        req.userId,
        input.mimeType,
        input.fileSize,
        input.originalName,
        input.fileId
      ]
    );

    const [rows] = await pool.execute(CERTIFICATE_META_SQL, [req.userId]);
    res.status(201).json({
      certificate: certificateResponse(rows[0], req)
    });
  })
);

// 本地开发：multipart 上传，照片存 MySQL BLOB。
router.post(
  '/',
  uploadSinglePhoto,
  asyncHandler(async function (req, res) {
    if (!req.file || !req.file.buffer || !req.file.size) {
      throw new ApiError(400, 'PHOTO_REQUIRED', '请选择一张潜水证照片');
    }

    const mimeType = sniffImageMime(req.file.buffer);
    if (!mimeType) {
      throw new ApiError(
        400,
        'INVALID_IMAGE_DATA',
        '照片内容不是有效的 JPG、PNG 或 WebP 图片'
      );
    }

    const originalName = sanitizeName(req.file.originalname);

    await pool.execute(
      'INSERT INTO dive_certificates ' +
        '(user_id, image_data, mime_type, file_size, original_name, cloud_file_id) ' +
        'VALUES (?, ?, ?, ?, ?, ?) AS incoming ' +
        'ON DUPLICATE KEY UPDATE ' +
        'image_data = incoming.image_data, ' +
        'mime_type = incoming.mime_type, ' +
        'file_size = incoming.file_size, ' +
        'original_name = incoming.original_name, ' +
        'cloud_file_id = incoming.cloud_file_id',
      [
        req.userId,
        req.file.buffer,
        mimeType,
        req.file.size,
        originalName,
        ''
      ]
    );

    const [rows] = await pool.execute(CERTIFICATE_META_SQL, [req.userId]);
    res.status(201).json({
      certificate: certificateResponse(rows[0], req)
    });
  })
);

router.delete(
  '/',
  asyncHandler(async function (req, res) {
    const [rows] = await pool.execute(
      'SELECT cloud_file_id FROM dive_certificates WHERE user_id = ? LIMIT 1',
      [req.userId]
    );
    const fileId = rows.length ? rows[0].cloud_file_id || '' : '';

    await pool.execute('DELETE FROM dive_certificates WHERE user_id = ?', [
      req.userId
    ]);

    res.json({ ok: true, fileId: fileId });
  })
);

module.exports = router;
