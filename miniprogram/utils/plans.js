var config = require('../config');
var format = require('./format');
var localStore = require('./local-store');

function fetchAllPlans() {
  var database = wx.cloud.database();
  var all = [];
  var pageSize = 20;
  var maxPlans = 200;

  function loadPage(skip) {
    return database
      .collection(config.plansCollection)
      .orderBy('departDate', 'asc')
      .skip(skip)
      .limit(pageSize)
      .get()
      .then(function (res) {
        var items = res.data || [];
        all = all.concat(items);
        if (items.length === pageSize && all.length < maxPlans) {
          return loadPage(all.length);
        }
        return all;
      });
  }

  return loadPage(0).catch(function () {
    return [];
  }).then(function (items) {
    var cloudList = items || [];
    var cloudSourceIds = {};
    cloudList.forEach(function (plan) {
      if (plan && plan.sourceLocalId) {
        cloudSourceIds[plan.sourceLocalId] = true;
      }
    });
    var localList = localStore.list('plans').filter(function (plan) {
      return !(plan && plan._id && cloudSourceIds[plan._id]);
    });
    return cloudList.concat(localList);
  });
}

function shortDay(value) {
  if (!value) {
    return '';
  }
  var parts = String(value).split('-');
  if (parts.length < 3) {
    return String(value);
  }
  return Number(parts[1]) + '.' + Number(parts[2]);
}

function parseDateMs(value) {
  if (!value) {
    return 0;
  }
  var date = new Date(String(value).replace(/-/g, '/') + ' 00:00:00');
  return isNaN(date.getTime()) ? 0 : date.getTime();
}

function getCountdownLabel(plan) {
  var item = plan || {};
  var start = item.departDate || item.returnDate || '';
  var end = item.returnDate || item.departDate || '';
  if (!start || !end) {
    return '';
  }

  var today = format.getNowParts().date;
  if (end < today) {
    return '';
  }
  if (start <= today) {
    return start === today ? '今天出发' : '行程中';
  }

  var startMs = parseDateMs(start);
  var todayMs = parseDateMs(today);
  if (!startMs || !todayMs) {
    return '';
  }
  var days = Math.round((startMs - todayMs) / 86400000);
  if (days === 1) {
    return '明天出发';
  }
  if (days > 1) {
    return days + ' 天后';
  }
  return '今天出发';
}

function normalizePlan(plan) {
  var departShort = format.formatDateCompact(plan.departDate);
  var returnShort = format.formatDateCompact(plan.returnDate);
  var returnLabel = returnShort;
  if (
    departShort &&
    returnShort &&
    departShort.slice(0, 4) === returnShort.slice(0, 4)
  ) {
    returnLabel = returnShort.slice(5);
  }
  var parts = [departShort, plan.shop].filter(Boolean);
  var legacyTodos = Array.isArray(plan.todos) ? plan.todos : [];
  var bookings = (Array.isArray(plan.bookings) ? plan.bookings : [])
    .concat(
      legacyTodos.map(function (todo) {
        return {
          name: todo.text || '',
          detail: '',
          done: Boolean(todo.done)
        };
      })
    )
    .filter(function (item) {
      return item && (item.name || item.detail);
    });
  var flights = Array.isArray(plan.flights) ? plan.flights : [];
  var rawItinerary = Array.isArray(plan.itinerary) ? plan.itinerary : [];
  var bookingDone = bookings.filter(function (item) {
    return item.done;
  }).length;
  var taskParts = [];

  if (rawItinerary.length) {
    taskParts.push('每日安排 ' + rawItinerary.length + ' 条');
  }
  if (flights.length) {
    taskParts.push('航班 ' + flights.length + ' 段');
  }
  if (bookings.length) {
    taskParts.push('预定与待办 ' + bookingDone + '/' + bookings.length);
  }

  var normalizedFlights = flights.map(function (flight) {
    var shortDate = flight.date ? flight.date.slice(5) : '';
    var shortArrivalDate = flight.arrivalDate
      ? flight.arrivalDate.slice(5)
      : '';
    var dayOffset = 0;
    if (flight.date && flight.arrivalDate) {
      var start = new Date(flight.date.replace(/-/g, '/') + ' 00:00:00');
      var end = new Date(
        flight.arrivalDate.replace(/-/g, '/') + ' 00:00:00'
      );
      if (
        !isNaN(start.getTime()) &&
        !isNaN(end.getTime())
      ) {
        dayOffset = Math.round(
          (end.getTime() - start.getTime()) / 86400000
        );
      }
    }

    var departLabel = [shortDate, flight.time].filter(Boolean).join(' ');
    var arrivalLabel = [
      shortArrivalDate,
      flight.arrivalTime
    ]
      .filter(Boolean)
      .join(' ');
    var dayLabel = '';
    if (dayOffset === 1) {
      dayLabel = '次日';
    } else if (dayOffset > 1) {
      dayLabel = '第 ' + (dayOffset + 1) + ' 天';
    }

    return Object.assign({}, flight, {
      carrierLabel: [flight.airline, flight.flightNo]
        .filter(Boolean)
        .join(' '),
      dateTimeShort: departLabel,
      arrivalDateTimeShort: arrivalLabel,
      routeLabel: [flight.from, flight.to].filter(Boolean).join(' → '),
      dateText: [flight.date, flight.time].filter(Boolean).join(' '),
      arrivalText: arrivalLabel,
      dayLabel: dayLabel,
      departClock: flight.time || '',
      arrivalClock: flight.arrivalTime || '',
      departDay: shortDate,
      arrivalDay: shortArrivalDate,
      hasDetail: Boolean(
        flight.time ||
          flight.arrivalTime ||
          flight.from ||
          flight.to
      )
    });
  });

  var normalizedItinerary = rawItinerary
    .filter(function (day) {
      return day && (day.date || String(day.text || '').trim());
    })
    .map(function (day) {
      var date = day.date || '';
      var endDate = day.endDate || '';
      // 旧数据只填了一边时补齐，并保证结束日期不早于开始日期。
      if (date && !endDate) {
        endDate = date;
      } else if (endDate && !date) {
        date = endDate;
      }
      if (date && endDate && endDate < date) {
        endDate = date;
      }

      var startShort = shortDay(date);
      var endShort = shortDay(endDate);
      var label =
        endShort && endShort !== startShort
          ? startShort + '-' + endShort
          : startShort;
      return Object.assign({}, day, {
        date: date,
        endDate: endDate,
        text: String(day.text || '').trim(),
        dayLabel: label,
        startLabel: startShort,
        endLabel: endShort,
        singleDay: Boolean(date && endDate && date === endDate)
      });
    })
    .sort(function (a, b) {
      return (a.date || '') < (b.date || '') ? -1 : 1;
    });

  var normalizedCosts = (Array.isArray(plan.costs) ? plan.costs : []).map(
    function (cost) {
      var amount = Number(cost.amount) || 0;
      var expr = cost.amountExpr ? String(cost.amountExpr) : '';
      return Object.assign({}, cost, {
        amount: amount,
        amountExpr: expr,
        amountLabel: expr ? expr + ' = ¥' + amount : '¥' + amount
      });
    }
  );

  return Object.assign({}, plan, {
    costs: normalizedCosts,
    bookings: bookings,
    flights: normalizedFlights,
    itinerary: normalizedItinerary,
    itineraryCount: normalizedItinerary.length,
    departShort: departShort,
    returnShort: returnShort,
    summaryLine: parts.join(' · ') || '查看计划',
    dateRangeLabel: returnShort
      ? departShort + ' → ' + returnLabel
      : departShort,
    costLabel: '¥' + (Number(plan.totalCost) || 0),
    taskSummary: taskParts.join(' · '),
    countdownLabel: getCountdownLabel(plan)
  });
}

function sortPlans(plans) {
  var today = format.getNowParts().date;
  var upcoming = [];
  var past = [];

  (plans || []).forEach(function (plan) {
    if ((plan.returnDate || plan.departDate || '') < today) {
      past.push(plan);
    } else {
      upcoming.push(plan);
    }
  });

  upcoming.sort(function (a, b) {
    return (a.departDate || '') < (b.departDate || '') ? -1 : 1;
  });
  past.sort(function (a, b) {
    return (a.departDate || '') > (b.departDate || '') ? -1 : 1;
  });

  return upcoming.concat(past);
}

function getNextPlan(plans) {
  var today = format.getNowParts().date;
  var upcoming = (plans || [])
    .filter(function (plan) {
      return (plan.returnDate || plan.departDate || '') >= today;
    })
    .sort(function (a, b) {
      return (a.departDate || '') < (b.departDate || '') ? -1 : 1;
    });

  if (upcoming.length) {
    return upcoming[0];
  }

  var sorted = (plans || []).slice().sort(function (a, b) {
    return (a.departDate || '') > (b.departDate || '') ? -1 : 1;
  });
  return sorted[0] || null;
}

function buildCloudPlanPayload(data) {
  var payload = Object.assign({}, data || {});
  delete payload._id;
  delete payload._openid;
  delete payload.storageMode;
  delete payload.createdAt;
  delete payload.updatedAt;
  return payload;
}

function addPlanToCloud(data, sourceLocalId) {
  try {
    var database = wx.cloud.database();
    var payload = buildCloudPlanPayload(data);
    if (sourceLocalId) {
      payload.sourceLocalId = sourceLocalId;
    }
    payload.createdAt = database.serverDate();
    payload.updatedAt = database.serverDate();
    return database
      .collection(config.plansCollection)
      .add({ data: payload })
      .then(function (res) {
        return res && res._id;
      });
  } catch (error) {
    return Promise.reject(error);
  }
}

function uploadLocalPlan(localPlan) {
  var plan = localPlan || {};
  return addPlanToCloud(plan, plan._id || '');
}

module.exports = {
  fetchAllPlans: fetchAllPlans,
  normalizePlan: normalizePlan,
  sortPlans: sortPlans,
  getNextPlan: getNextPlan,
  getCountdownLabel: getCountdownLabel,
  buildCloudPlanPayload: buildCloudPlanPayload,
  addPlanToCloud: addPlanToCloud,
  uploadLocalPlan: uploadLocalPlan
};
