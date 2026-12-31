var WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
var WEEKDAYS_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

function pad(value) {
  return value < 10 ? '0' + value : String(value);
}

function parseServerDate(value) {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'number') {
    var numericDate = new Date(value);
    return isNaN(numericDate.getTime()) ? null : numericDate;
  }

  var text = String(value);
  var dateOnly = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) {
    return new Date(
      Number(dateOnly[1]),
      Number(dateOnly[2]) - 1,
      Number(dateOnly[3])
    );
  }

  var normalized = text.replace(' ', 'T');
  var date = new Date(normalized);
  if (isNaN(date.getTime())) {
    return null;
  }
  return date;
}

function splitServerDateTime(value) {
  var match = String(value || '').match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/
  );
  if (!match) {
    return null;
  }
  return {
    date: match[1] + '-' + match[2] + '-' + match[3],
    time: match[4] + ':' + match[5]
  };
}

function formatDateCompact(value) {
  var date = parseServerDate(value);
  if (!date) {
    return String(value || '');
  }
  return (
    date.getFullYear() +
    '.' +
    pad(date.getMonth() + 1) +
    '.' +
    pad(date.getDate())
  );
}

function formatDepth(value) {
  var number = Number(value);
  if (!isFinite(number) || number <= 0) {
    return '0';
  }
  return String(Math.round(number * 10) / 10);
}

function formatDuration(seconds) {
  var total = Math.max(0, Math.floor(Number(seconds) || 0));
  return Math.floor(total / 60) + ':' + pad(total % 60);
}

/**
 * 兼容旧记录：旧记录只有 diveTime，没有 diveType、diveDate 等字段。
 */
function normalizePhotos(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  var seen = {};
  var photos = [];
  value.forEach(function (photo) {
    var source =
      typeof photo === 'string'
        ? photo
        : photo && typeof photo === 'object'
          ? photo.src || photo.fileId || photo.localPath || ''
          : '';
    source = String(source || '').trim();
    if (!source || seen[source]) {
      return;
    }
    seen[source] = true;
    photos.push(source);
  });
  return photos.slice(0, 9);
}

function normalizeLog(log) {
  var item = log || {};
  var type = item.diveType === 'freedive' ? 'freedive' : 'scuba';
  var legacyParts = splitServerDateTime(item.diveTime);
  var diveDate =
    item.diveDate ||
    (legacyParts ? legacyParts.date : String(item.diveTime || '').slice(0, 10));
  var startTime =
    item.startTime !== undefined
      ? item.startTime
      : legacyParts
        ? legacyParts.time
        : '';
  var endDate = type === 'scuba' ? item.diveEndDate || '' : '';
  var sites =
    type === 'scuba' && Array.isArray(item.diveSites)
      ? item.diveSites
          .map(function (site) {
            return {
              name: String(site.name || '').trim(),
              time: site.time || ''
            };
          })
          .filter(function (site) {
            return site.name;
          })
      : [];
  var normalizedStartTime =
    type === 'scuba' ? startTime || (sites[0] && sites[0].time) || '' : '';
  var longestDiveTime =
    type === 'freedive'
      ? Number(item.longestDiveTime) || Number(item.breathHold) || 0
      : 0;

  return Object.assign({}, item, {
    id: item._id || item.id,
    diveType: type,
    diveDate: diveDate,
    diveEndDate: endDate,
    startTime: normalizedStartTime,
    diveSites: type === 'scuba' ? sites : [],
    bottleCount: type === 'scuba' ? Number(item.bottleCount) || 0 : 0,
    maxDepth: type === 'freedive' ? Number(item.maxDepth) || 0 : 0,
    diveCount:
      type === 'freedive' ? Math.max(1, Number(item.diveCount) || 1) : 1,
    longestDiveTime: longestDiveTime,
    underwaterTime:
      type === 'freedive' ? Number(item.underwaterTime) || 0 : 0,
    waterType: type === 'freedive' ? item.waterType || '' : '',
    waterTemp: type === 'scuba' ? Number(item.waterTemp) || 0 : 0,
    breathHold: type === 'freedive' ? Number(item.breathHold) || 0 : 0,
    photos: normalizePhotos(item.photos),
    location: item.location || ''
  });
}

function dateRangeParts(log) {
  var start = parseServerDate(log.diveDate || log.diveTime);
  var end = parseServerDate(log.diveEndDate);
  if (!start) {
    return null;
  }
  if (!end || log.diveEndDate === log.diveDate) {
    return { start: start, end: start, range: false };
  }
  return { start: start, end: end, range: true };
}

function shortDateValue(date) {
  return (
    date.getFullYear() +
    '.' +
    pad(date.getMonth() + 1) +
    '.' +
    pad(date.getDate())
  );
}

function buildDateLabels(log) {
  var parts = dateRangeParts(log);
  if (!parts) {
    return {
      day: '--',
      weekday: '',
      year: '',
      dateLabel: '',
      fullDate: log.diveDate || '',
      timeLabel: ''
    };
  }

  var start = parts.start;
  var end = parts.end;
  var weekday = WEEKDAYS[start.getDay()];
  var timeLabel = log.diveType === 'scuba' ? log.startTime || '' : '';
  var dateLabel;
  var fullDate;

  if (parts.range) {
    if (start.getFullYear() === end.getFullYear()) {
      dateLabel =
        shortDateValue(start) +
        ' – ' +
        pad(end.getMonth() + 1) +
        '.' +
        pad(end.getDate());
      fullDate =
        start.getFullYear() +
        '年' +
        (start.getMonth() + 1) +
        '月' +
        start.getDate() +
        '日 – ' +
        (end.getMonth() + 1) +
        '月' +
        end.getDate() +
        '日';
    } else {
      dateLabel = shortDateValue(start) + ' – ' + shortDateValue(end);
      fullDate =
        start.getFullYear() +
        '年' +
        (start.getMonth() + 1) +
        '月' +
        start.getDate() +
        '日 – ' +
        end.getFullYear() +
        '年' +
        (end.getMonth() + 1) +
        '月' +
        end.getDate() +
        '日';
    }
    fullDate += ' · ' + weekday;
    if (timeLabel) {
      fullDate += ' ' + timeLabel;
    }
  } else {
    dateLabel = shortDateValue(start);
    fullDate =
      start.getFullYear() +
      '年' +
      (start.getMonth() + 1) +
      '月' +
      start.getDate() +
      '日 · ' +
      weekday;
    if (timeLabel) {
      fullDate += ' ' + timeLabel;
    }
  }

  return {
    day: pad(start.getDate()),
    weekday: weekday,
    weekdayShort: WEEKDAYS_SHORT[start.getDay()],
    year: String(start.getFullYear()),
    month: start.getMonth() + 1,
    dateLabel: dateLabel,
    fullDate: fullDate,
    timeLabel: timeLabel
  };
}

function decorateLog(log) {
  var item = normalizeLog(log);
  var labels = buildDateLabels(item);
  var typeLabel = item.diveType === 'freedive' ? '自由潜' : '水肺潜水';

  return Object.assign({}, item, labels, {
    typeLabel: typeLabel,
    waterTempLabel:
      item.waterTemp > 0 ? item.waterTemp + ' °C' : '',
    siteCountLabel:
      item.diveSites && item.diveSites.length > 1
        ? item.diveSites.length + ' 个潜点'
        : '',
    coverPhoto: item.photos[0] || '',
    photoCount: item.photos.length,
    displayLocation:
      item.location ||
      (item.diveType === 'freedive' ? '自由潜' : '未命名潜点'),
    distanceLabel:
      item.diveType === 'freedive'
        ? formatDepth(item.maxDepth) + ' m'
        : '',
    durationLabel:
      item.diveType === 'freedive' && item.longestDiveTime
        ? formatDuration(item.longestDiveTime)
        : '',
    underwaterTimeLabel:
      item.diveType === 'freedive' && item.underwaterTime
        ? formatDuration(item.underwaterTime)
        : '',
    diveCountLabel:
      item.diveType === 'freedive' ? item.diveCount + ' 次' : '',
    recordNo: ('0000' + item.id).slice(-4)
  });
}

function groupLogs(items) {
  var groups = [];
  var index = {};

  (items || []).forEach(function (raw) {
    var log = decorateLog(raw);
    var date = parseServerDate(log.diveDate);
    var key = date
      ? date.getFullYear() + '-' + pad(date.getMonth() + 1)
      : 'unknown';
    var title = date
      ? date.getFullYear() + '年' + (date.getMonth() + 1) + '月'
      : '未标注日期';

    if (!index[key]) {
      index[key] = {
        key: key,
        title: title,
        count: 0,
        diveCount: 0,
        items: []
      };
      groups.push(index[key]);
    }
    index[key].items.push(log);
    index[key].count += 1;
    index[key].diveCount += Number(log.diveCount) || 1;
  });

  return groups;
}

function groupLogsByLocation(items) {
  var groups = [];
  var index = {};

  (items || []).forEach(function (raw) {
    var log = decorateLog(raw);
    var title = (log.location || '').trim() || '未命名潜点';
    var key = title;

    if (!index[key]) {
      index[key] = {
        key: key,
        title: title,
        count: 0,
        diveCount: 0,
        latestDate: '',
        latestLabel: '',
        items: []
      };
      groups.push(index[key]);
    }

    var effectiveDate = log.diveEndDate || log.diveDate || '';
    if (effectiveDate > index[key].latestDate) {
      index[key].latestDate = effectiveDate;
    }
    index[key].items.push(log);
    index[key].count += 1;
    index[key].diveCount += Number(log.diveCount) || 1;
  });

  groups.forEach(function (group) {
    group.latestLabel = formatDateCompact(group.latestDate);
  });

  groups.sort(function (a, b) {
    if (a.latestDate === b.latestDate) {
      return a.title < b.title ? -1 : a.title > b.title ? 1 : 0;
    }
    return a.latestDate < b.latestDate ? 1 : -1;
  });

  return groups;
}

function getNowParts() {
  var now = new Date();
  return {
    date:
      now.getFullYear() +
      '-' +
      pad(now.getMonth() + 1) +
      '-' +
      pad(now.getDate()),
    time: pad(now.getHours()) + ':' + pad(now.getMinutes()),
    year: String(now.getFullYear())
  };
}

function formatTimestamp(value) {
  var date = parseServerDate(value);
  if (!date) {
    return '';
  }
  return (
    date.getFullYear() +
    '.' +
    pad(date.getMonth() + 1) +
    '.' +
    pad(date.getDate()) +
    ' ' +
    pad(date.getHours()) +
    ':' +
    pad(date.getMinutes())
  );
}

module.exports = {
  pad: pad,
  parseServerDate: parseServerDate,
  splitServerDateTime: splitServerDateTime,
  formatDateCompact: formatDateCompact,
  formatDepth: formatDepth,
  formatDuration: formatDuration,
  normalizeLog: normalizeLog,
  decorateLog: decorateLog,
  groupLogs: groupLogs,
  groupLogsByLocation: groupLogsByLocation,
  getNowParts: getNowParts,
  formatTimestamp: formatTimestamp
};
