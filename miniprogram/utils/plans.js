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
    return items.concat(localStore.list('plans'));
  });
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
  var bookings = Array.isArray(plan.bookings) ? plan.bookings : [];
  var todos = Array.isArray(plan.todos) ? plan.todos : [];
  var flights = Array.isArray(plan.flights) ? plan.flights : [];
  var bookingDone = bookings.filter(function (item) {
    return item.done;
  }).length;
  var todoDone = todos.filter(function (item) {
    return item.done;
  }).length;
  var taskParts = [];

  if (flights.length) {
    taskParts.push('航班 ' + flights.length + ' 段');
  }
  if (bookings.length) {
    taskParts.push('预定 ' + bookingDone + '/' + bookings.length);
  }
  if (todos.length) {
    taskParts.push('TODO ' + todoDone + '/' + todos.length);
  }

  var normalizedFlights = flights.map(function (flight) {
    var shortDate = flight.date ? flight.date.slice(5) : '';
    var shortArrivalDate = flight.arrivalDate
      ? flight.arrivalDate.slice(5)
      : '';
    return Object.assign({}, flight, {
      carrierLabel: [flight.airline, flight.flightNo]
        .filter(Boolean)
        .join(' '),
      dateTimeShort: [shortDate, flight.time].filter(Boolean).join(' '),
      arrivalDateTimeShort: [shortArrivalDate, flight.arrivalTime]
        .filter(Boolean)
        .join(' ')
    });
  });

  return Object.assign({}, plan, {
    costs: Array.isArray(plan.costs) ? plan.costs : [],
    bookings: bookings,
    todos: todos,
    flights: normalizedFlights,
    departShort: departShort,
    returnShort: returnShort,
    summaryLine: parts.join(' · ') || '查看计划',
    dateRangeLabel: returnShort
      ? departShort + ' → ' + returnLabel
      : departShort,
    costLabel: '¥' + (Number(plan.totalCost) || 0),
    taskSummary: taskParts.join(' · ')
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

module.exports = {
  fetchAllPlans: fetchAllPlans,
  normalizePlan: normalizePlan,
  sortPlans: sortPlans,
  getNextPlan: getNextPlan
};
