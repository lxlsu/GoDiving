'use strict';

const { ApiError } = require('./errors');

function normalizeDiveTime(value) {
  if (typeof value !== 'string') {
    throw new ApiError(400, 'INVALID_DIVE_TIME', '请选择下潜日期和时间');
  }

  const match = value
    .trim()
    .match(
      /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/
    );

  if (!match) {
    throw new ApiError(400, 'INVALID_DIVE_TIME', '下潜时间格式不正确');
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] || 0);

  if (year < 1970 || year > 2100) {
    throw new ApiError(400, 'INVALID_DIVE_TIME', '下潜年份超出范围');
  }

  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute ||
    date.getUTCSeconds() !== second
  ) {
    throw new ApiError(400, 'INVALID_DIVE_TIME', '下潜日期或时间不存在');
  }

  function pad(number) {
    return number < 10 ? '0' + number : String(number);
  }

  return (
    year +
    '-' +
    pad(month) +
    '-' +
    pad(day) +
    ' ' +
    pad(hour) +
    ':' +
    pad(minute) +
    ':' +
    pad(second)
  );
}

function validateLogInput(body) {
  const input = body || {};
  const location =
    typeof input.location === 'string' ? input.location.trim() : '';

  if (!location) {
    throw new ApiError(400, 'INVALID_LOCATION', '请填写潜水地点');
  }
  if (location.length > 120) {
    throw new ApiError(400, 'INVALID_LOCATION', '潜水地点最多 120 个字');
  }

  const diveTime = normalizeDiveTime(input.diveTime);
  const bottleCount = Number(input.bottleCount);

  if (
    !Number.isInteger(bottleCount) ||
    bottleCount < 1 ||
    bottleCount > 99
  ) {
    throw new ApiError(400, 'INVALID_BOTTLE_COUNT', '瓶数需为 1 到 99 的整数');
  }

  let notes = '';
  if (input.notes !== undefined && input.notes !== null) {
    if (typeof input.notes !== 'string') {
      throw new ApiError(400, 'INVALID_NOTES', '潜水手记格式不正确');
    }
    notes = input.notes.trim();
  }
  if (notes.length > 500) {
    throw new ApiError(400, 'INVALID_NOTES', '潜水手记最多 500 个字');
  }

  return {
    location: location,
    diveTime: diveTime,
    bottleCount: bottleCount,
    notes: notes
  };
}

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ApiError(400, 'INVALID_ID', '记录编号不正确');
  }
  return id;
}

function parsePagination(query) {
  const rawPage = Number(query.page);
  const rawPageSize = Number(query.pageSize);
  let page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  let pageSize =
    Number.isInteger(rawPageSize) && rawPageSize > 0 ? rawPageSize : 50;

  page = Math.min(page, 1000000);
  pageSize = Math.min(100, pageSize);

  return {
    page: page,
    pageSize: pageSize,
    offset: (page - 1) * pageSize
  };
}

module.exports = {
  normalizeDiveTime,
  validateLogInput,
  parseId,
  parsePagination
};
