var format = require('./format');

function computeDiveStats(logs) {
  var list = logs || [];
  var scubaLogs = [];
  var freediveLogs = [];

  list.forEach(function (log) {
    if (log.diveType === 'freedive') {
      freediveLogs.push(log);
    } else {
      scubaLogs.push(log);
    }
  });

  var currentYear = String(new Date().getFullYear());

  function summary(items) {
    var locations = {};
    var yearDives = 0;
    var totalDives = 0;
    var totalBottles = 0;
    var maxDepth = 0;
    var longestDiveTime = 0;
    var latestDate = '';

    items.forEach(function (log) {
      var dives = Math.max(1, Number(log.diveCount) || 1);

      if (log.location) {
        locations[log.location] = true;
      }

      totalDives += dives;
      if (String(log.diveDate || '').slice(0, 4) === currentYear) {
        yearDives += dives;
      }

      totalBottles += Number(log.bottleCount) || 0;
      maxDepth = Math.max(maxDepth, Number(log.maxDepth) || 0);
      longestDiveTime = Math.max(
        longestDiveTime,
        Number(log.longestDiveTime) || 0
      );

      var effectiveDate = log.diveEndDate || log.diveDate || '';
      if (effectiveDate > latestDate) {
        latestDate = effectiveDate;
      }
    });

    return {
      count: items.length,
      totalDives: totalDives,
      totalBottles: totalBottles,
      totalLocations: Object.keys(locations).length,
      yearDives: yearDives,
      latestDate: latestDate,
      latestLabel: latestDate ? format.formatDateCompact(latestDate) : '',
      maxDepth: maxDepth,
      longestDiveTime: longestDiveTime
    };
  }

  return {
    scuba: summary(scubaLogs),
    freedive: summary(freediveLogs)
  };
}

module.exports = {
  computeDiveStats: computeDiveStats
};
