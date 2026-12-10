'use strict';

class ApiError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function asyncHandler(handler) {
  return function (req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: '接口不存在'
    }
  });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error && error.name === 'MulterError') {
    const message =
      error.code === 'LIMIT_FILE_SIZE'
        ? '照片不能超过 8MB'
        : '照片上传失败，请重新选择';
    res.status(400).json({
      error: {
        code: error.code || 'UPLOAD_ERROR',
        message: message
      }
    });
    return;
  }

  if (error && error.type === 'entity.parse.failed') {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: '请求内容不是有效的 JSON'
      }
    });
    return;
  }

  if (error && error.type === 'entity.too.large') {
    res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: '请求内容过大'
      }
    });
    return;
  }

  const statusCode = error instanceof ApiError ? error.statusCode : 500;
  const code = error instanceof ApiError ? error.code : 'INTERNAL_ERROR';
  const message =
    error instanceof ApiError ? error.message : '服务器开小差了，请稍后重试';

  if (statusCode >= 500) {
    console.error('[dive-log] request failed:', error);
  }

  res.status(statusCode).json({
    error: {
      code: code,
      message: message
    }
  });
}

module.exports = {
  ApiError,
  asyncHandler,
  notFoundHandler,
  errorHandler
};
