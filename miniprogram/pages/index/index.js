var config = require('../../config');
var format = require('../../utils/format');
var statsUtil = require('../../utils/stats');
var localStore = require('../../utils/local-store');
var plansUtil = require('../../utils/plans');
var exportUtil = require('../../utils/export');

function getLayout() {
  var system = wx.getWindowInfo
    ? wx.getWindowInfo()
    : wx.getSystemInfoSync();
  var statusBarHeight = system.statusBarHeight || 20;
  var navBarHeight = 44;

  try {
    var menu = wx.getMenuButtonBoundingClientRect();
    if (menu && menu.height && menu.top >= statusBarHeight) {
      navBarHeight =
        (menu.top - statusBarHeight) * 2 + menu.height;
    }
  } catch (error) {
    navBarHeight = 44;
  }

  return {
    statusBarHeight: statusBarHeight,
    navBarHeight: navBarHeight,
    navTotalHeight: statusBarHeight + navBarHeight
  };
}

function fetchAllLogs() {
  var database = wx.cloud.database();
  var all = [];
  var pageSize = config.pageSize || 20;
  var maxLogs = config.maxLogs || 2000;

  function loadPage(skip) {
    return database
      .collection(config.logsCollection)
      .orderBy('diveTime', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get()
      .then(function (res) {
        var items = res.data || [];
        all = all.concat(items);
        if (items.length === pageSize && all.length < maxLogs) {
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
    cloudList.forEach(function (item) {
      if (item && item.sourceLocalId) {
        cloudSourceIds[item.sourceLocalId] = true;
      }
    });
    var localList = localStore.list('logs').filter(function (item) {
      return !(item && item._id && cloudSourceIds[item._id]);
    });
    return cloudList.concat(localList);
  });
}

function buildTabs(scubaCount, freediveCount) {
  return [
    { key: 'scuba', label: '水肺', en: 'SCUBA', count: scubaCount },
    { key: 'freedive', label: '自由潜', en: 'FREEDIVE', count: freediveCount }
  ];
}

function buildNextPlanSummary(plans) {
  var plan = plansUtil.getNextPlan(plans);
  if (!plan) {
    return null;
  }

  var today = format.getNowParts().date;
  var end = plan.returnDate || plan.departDate || '';
  if (!end || end < today) {
    return null;
  }

  return {
    _id: plan._id || '',
    destination: plan.destination || '未命名计划',
    dateRangeLabel: plan.dateRangeLabel || '',
    countdown: plansUtil.getCountdownLabel(plan)
  };
}

function filterLogs(logs, keyword) {
  var query = String(keyword || '').trim().toLowerCase();
  if (!query) {
    return logs || [];
  }

  return (logs || []).filter(function (log) {
    var fields = [
      log.location,
      log.diveDate,
      log.diveEndDate,
      log.waterType
    ];
    (log.diveSites || []).forEach(function (site) {
      fields.push(site.name);
    });
    return fields.join(' ').toLowerCase().indexOf(query) > -1;
  });
}

function countDives(logs) {
  return (logs || []).reduce(function (total, log) {
    return total + (Number(log.diveCount) || 1);
  }, 0);
}

Page({
  data: {
    statusBarHeight: 20,
    navBarHeight: 44,
    navTotalHeight: 64,
    currentYear: '',
    activeType: 'scuba',
    scubaSort: 'time',
    freediveSort: 'time',
    tabs: buildTabs(0, 0),
    heroValue: '0',
    heroUnit: '瓶',
    heroCaption: '累计瓶数 · TOTAL BOTTLES',
    stat1Value: '0',
    stat1Label: '潜水次数',
    stat2Value: '0',
    stat2Label: '探索地点',
    stat3Value: '0',
    stat3Label: '今年下潜',
    latestLabel: '',
    sectionKicker: 'SCUBA RECORDS',
    sectionTitle: '水肺记录',
    sectionCount: 0,
    emptyTitle: '第一口气，从这里开始',
    emptyDescLine1: '记录水肺或自由潜，',
    emptyDescLine2: '让每一次下潜都有迹可循。',
    sections: [],
    skeletons: [1, 2, 3],
    loading: true,
    loaded: false,
    error: '',
    exporting: false,
    nextPlan: null,
    keyword: '',
    searchVisible: false,
    searchNoResult: false,
    hasPhotos: false,
    photoFirst: false
  },

  onLoad: function () {
    var now = format.getNowParts();
    this.setData(
      Object.assign(
        {
          currentYear: now.year
        },
        getLayout()
      )
    );
  },

  onShow: function () {
    var globalData = getApp().globalData || {};
    if (!this._hasLoaded || globalData.logsDirty) {
      globalData.logsDirty = false;
      this.loadData(false);
    }
    this.loadNextPlan();
  },

  onPullDownRefresh: function () {
    this.loadData(true);
    this.loadNextPlan();
  },

  loadNextPlan: function () {
    var self = this;
    var seq = (this._nextPlanSeq || 0) + 1;
    this._nextPlanSeq = seq;

    return plansUtil
      .fetchAllPlans()
      .then(function (items) {
        if (self._nextPlanSeq !== seq) {
          return;
        }
        var plans = (items || []).map(plansUtil.normalizePlan);
        self.setData({
          nextPlan: buildNextPlanSummary(plans)
        });
      })
      .catch(function () {
        if (self._nextPlanSeq === seq) {
          self.setData({ nextPlan: null });
        }
      });
  },

  loadData: function (fromPullDown) {
    var self = this;

    if (this._loading) {
      if (fromPullDown) {
        wx.stopPullDownRefresh();
      }
      return;
    }

    this._loading = true;
    this.setData({
      loading: !this.data.loaded,
      error: ''
    });

    fetchAllLogs()
      .then(function (items) {
        var logs = (items || []).map(format.normalizeLog);
        logs.sort(function (a, b) {
          var aDate = a.diveEndDate || a.diveDate || '';
          var bDate = b.diveEndDate || b.diveDate || '';
          return aDate < bDate ? 1 : aDate > bDate ? -1 : 0;
        });
        var stats = statsUtil.computeDiveStats(logs);
        var scubaLogs = logs.filter(function (log) {
          return log.diveType === 'scuba';
        });
        var freediveLogs = logs.filter(function (log) {
          return log.diveType === 'freedive';
        });
        var app = getApp();
        if (app && app.globalData) {
          app.globalData.latestLogs = {
            scuba: scubaLogs[0] || null,
            freedive: freediveLogs[0] || null
          };
        }

        self._views = {
          scuba: {
            heroValue: String(stats.scuba.totalBottles),
            heroUnit: '瓶',
            heroCaption: '累计瓶数 · TOTAL BOTTLES',
            stat1Value: String(stats.scuba.count),
            stat1Label: '潜水次数',
            stat2Value: String(stats.scuba.totalLocations),
            stat2Label: '探索地点',
            stat3Value: String(stats.scuba.yearDives),
            stat3Label: '今年下潜',
            latestLabel: stats.scuba.latestLabel,
            sectionKicker: 'SCUBA RECORDS',
            sectionTitle: '水肺记录',
            sectionCount: stats.scuba.count,
            logs: scubaLogs,
            emptyTitle: '还没有水肺记录',
            emptyDescLine1: '记录第一次水肺下潜，',
            emptyDescLine2: '把气瓶和潜点留在这里。',
            sectionsTime: format.groupLogs(scubaLogs),
            sectionsByLocation: format.groupLogsByLocation(scubaLogs)
          },
          freedive: {
            heroValue: format.formatDepth(stats.freedive.maxDepth),
            heroUnit: 'm',
            heroCaption: '最大深度 · MAX DEPTH',
            stat1Value: stats.freedive.longestDiveTime
              ? format.formatDuration(stats.freedive.longestDiveTime)
              : '—',
            stat1Label: '单次最长',
            stat2Value: String(stats.freedive.totalDives),
            stat2Label: '自由潜次数',
            stat3Value: String(stats.freedive.yearDives),
            stat3Label: '今年下潜',
            latestLabel: stats.freedive.latestLabel,
            sectionKicker: 'FREEDIVE RECORDS',
            sectionTitle: '自由潜记录',
            sectionCount: stats.freedive.totalDives,
            logs: freediveLogs,
            emptyTitle: '还没有自由潜记录',
            emptyDescLine1: '记录深度、次数与潜水时长，',
            emptyDescLine2: '看见自己每一次的进步。',
            sectionsTime: format.groupLogs(freediveLogs),
            sectionsByLocation: format.groupLogsByLocation(freediveLogs)
          }
        };

        var activeType = self.data.activeType;
        var app = getApp();
        var preferredType =
          app.globalData && app.globalData.lastDiveType;
        if (preferredType === 'scuba' || preferredType === 'freedive') {
          activeType = preferredType;
          app.globalData.lastDiveType = '';
        } else if (
          !self._hasLoaded &&
          stats.scuba.count === 0 &&
          stats.freedive.totalDives > 0
        ) {
          activeType = 'freedive';
        }

        self._hasLoaded = true;
        self.setData({
          tabs: buildTabs(stats.scuba.count, stats.freedive.totalDives),
          loaded: true,
          loading: false,
          error: ''
        });
        self.applyView(activeType);
      })
      .catch(function (error) {
        var message = (error && error.errMsg) || '加载潜水日志失败';
        if (message.indexOf('collection not exists') > -1) {
          message = '云数据库集合不存在，请先创建 dive_logs 集合';
        } else if (
          message.indexOf('permission') > -1 ||
          message.indexOf('PERMISSION') > -1
        ) {
          message =
            '没有云数据库读取权限，请把集合权限设为“读取和修改本人数据[PRIVATE]”';
        } else if (error && error.message) {
          message = error.message;
        }
        self.setData({
          loading: false,
          error: message
        });
      })
      .then(function () {
        self._loading = false;
        if (fromPullDown) {
          wx.stopPullDownRefresh();
        }
      });
  },

  applyView: function (type, sortOverride) {
    var view = this._views && this._views[type];
    if (!view) {
      return;
    }

    var patch = Object.assign({}, view);
    delete patch.sectionsTime;
    delete patch.sectionsByLocation;
    delete patch.logs;
    var sort =
      sortOverride ||
      (type === 'scuba' ? this.data.scubaSort : this.data.freediveSort) ||
      'time';
    var keyword = String(this.data.keyword || '').trim();
    var logs = view.logs || [];
    var filtered = filterLogs(logs, keyword);
    if (keyword) {
      patch.sections =
        sort === 'location'
          ? format.groupLogsByLocation(filtered)
          : format.groupLogs(filtered);
      patch.sectionCount = countDives(filtered);
    } else {
      patch.sections =
        sort === 'location' ? view.sectionsByLocation : view.sectionsTime;
    }
    patch.searchVisible = logs.length > 0 || Boolean(keyword);
    patch.searchNoResult = Boolean(keyword) && filtered.length === 0;
    patch.hasPhotos = logs.some(function (log) {
      return Boolean(log.photos && log.photos.length);
    });
    patch.sectionKicker =
      sort === 'location'
        ? 'DIVE SITES'
        : type === 'scuba'
          ? 'SCUBA RECORDS'
          : 'FREEDIVE RECORDS';

    this.setData(
      Object.assign(
        {
          activeType: type
        },
        patch
      )
    );
  },

  switchType: function (event) {
    var type = event.currentTarget.dataset.type;
    if (!type || type === this.data.activeType) {
      return;
    }
    if (this.data.keyword) {
      this.setData({ keyword: '' });
    }
    this.applyView(type);
  },

  switchSort: function (event) {
    var sort =
      event.currentTarget.dataset.sort === 'location' ? 'location' : 'time';
    var type = this.data.activeType;
    var current = type === 'scuba' ? this.data.scubaSort : this.data.freediveSort;
    if (sort === current) {
      return;
    }
    var patch = {};
    if (type === 'scuba') {
      patch.scubaSort = sort;
    } else {
      patch.freediveSort = sort;
    }
    this.setData(patch);
    this.applyView(type, sort);
  },

  togglePhotoFirst: function () {
    this.setData({ photoFirst: !this.data.photoFirst });
  },

  retry: function () {
    this.loadData(false);
  },

  onSearchInput: function (event) {
    var value = event.detail.value || '';
    if (value === this.data.keyword) {
      return;
    }
    this.setData({ keyword: value });
    this.applyView(this.data.activeType);
  },

  clearSearch: function () {
    if (!this.data.keyword) {
      return;
    }
    this.setData({ keyword: '' });
    this.applyView(this.data.activeType);
  },

  goAdd: function () {
    wx.navigateTo({
      url: '/pages/log-edit/log-edit?type=' + this.data.activeType
    });
  },

  goDetail: function (event) {
    var id = event.currentTarget.dataset.id;
    wx.navigateTo({
      url:
        '/pages/log-detail/log-detail?id=' +
        encodeURIComponent(String(id))
    });
  },

  goCertificate: function () {
    wx.navigateTo({
      url: '/pages/certificate/certificate'
    });
  },

  goProfile: function () {
    wx.navigateTo({
      url: '/pages/profile/profile'
    });
  },

  goPlan: function () {
    wx.navigateTo({
      url: '/pages/plan-list/plan-list'
    });
  },

  goFeedback: function () {
    wx.navigateTo({
      url: '/pages/feedback/feedback'
    });
  },

  exportLogs: function () {
    var self = this;
    if (this.data.exporting) {
      return;
    }

    this.setData({ exporting: true });
    fetchAllLogs()
      .then(function (items) {
        var logs = (items || []).map(format.normalizeLog);
        logs.sort(function (a, b) {
          var aKey = (a.diveDate || '') + ' ' + (a.startTime || '');
          var bKey = (b.diveDate || '') + ' ' + (b.startTime || '');
          return aKey < bKey ? -1 : aKey > bKey ? 1 : 0;
        });

        if (!logs.length) {
          self.setData({ exporting: false });
          wx.showToast({ title: '还没有可导出的记录', icon: 'none' });
          return;
        }

        var lines = ['时间 地点 潜数'];
        var totalDives = 0;
        logs.forEach(function (log) {
          var time = log.diveDate || '';
          if (log.diveEndDate && log.diveEndDate !== log.diveDate) {
            var endDate =
              log.diveDate &&
              log.diveEndDate.slice(0, 4) === log.diveDate.slice(0, 4)
                ? log.diveEndDate.slice(5)
                : log.diveEndDate;
            time += '~' + endDate;
          }
          if (log.startTime) {
            time += ' ' + log.startTime;
          }
          var location = String(log.location || '')
            .replace(/\s+/g, ' ')
            .trim();
          var diveCount = Number(log.diveCount) || 1;
          totalDives += diveCount;
          lines.push(
            [time, location, diveCount + '潜']
              .filter(Boolean)
              .join(' ')
          );
        });
        lines.push('');
        lines.push('总潜数 ' + totalDives + '潜');

        exportUtil.shareTextFile(
          lines.join('\n'),
          '潜水记录.txt',
          function () {
            self.setData({ exporting: false });
          }
        );
      })
      .catch(function () {
        self.setData({ exporting: false });
        wx.showToast({ title: '导出失败，请稍后重试', icon: 'none' });
      });
  },

  onShareAppMessage: function () {
    return {
      title: '潜水日志 · 记录每一次下潜',
      path: '/pages/index/index'
    };
  }
});
