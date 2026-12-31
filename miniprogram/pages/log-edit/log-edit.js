var config = require('../../config');
var format = require('../../utils/format');
var localStore = require('../../utils/local-store');
var storageMode = require('../../utils/storage-mode');

function cloudErrorMessage(error, fallback) {
  var raw =
    (error && (error.errMsg || error.message)) ||
    fallback ||
    '操作失败，请稍后重试';

  if (raw.indexOf('collection not exists') > -1) {
    return '云数据库集合不存在，请先创建 ' + config.logsCollection + ' 集合';
  }
  if (
    raw.indexOf('permission') > -1 ||
    raw.indexOf('PERMISSION') > -1 ||
    raw.indexOf('-502003') > -1
  ) {
    return '没有云数据库权限，请把集合权限设为“读取和修改本人数据[PRIVATE]”';
  }
  return raw;
}

function noteLogIdChange(oldId, newId) {
  if (!oldId || !newId || oldId === newId) {
    return;
  }
  try {
    var app = getApp();
    if (app && app.globalData) {
      app.globalData.logIdMap = app.globalData.logIdMap || {};
      app.globalData.logIdMap[oldId] = newId;
    }
  } catch (error) {}
}

function emptyDiveSite() {
  return {
    key:
      'site_' +
      Date.now().toString(36) +
      '_' +
      Math.random().toString(36).slice(2, 7),
    name: '',
    time: '',
    swipeOffset: 0
  };
}

function daysInRange(start, end) {
  if (!start || !end) {
    return 1;
  }
  var startDate = new Date(start.replace(/-/g, '/') + ' 00:00:00');
  var endDate = new Date(end.replace(/-/g, '/') + ' 00:00:00');
  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
    return 1;
  }
  return Math.max(
    1,
    Math.floor((endDate.getTime() - startDate.getTime()) / 86400000) + 1
  );
}

function defaultBottlesForRange(start, end) {
  return Math.min(99, daysInRange(start, end) * 3);
}

Page({
  data: {
    ready: true,
    loadError: '',
    isEdit: false,
    typeLocked: false,
    diveType: 'scuba',
    isFreedive: false,
    today: '',
    location: '',
    date: '',
    endDate: '',
    startTime: '',
    bottleCount: 3,
    quickBottles: [3, 6, 9, 12],
    diveSites: [emptyDiveSite()],
    waterTemp: '',
    maxDepth: '',
    freediveCount: 1,
    longestMinutes: '',
    longestSeconds: '',
    underwaterMinutes: '',
    underwaterSeconds: '',
    waterType: '',
    waterTypeIndex: 0,
    waterTypeOptions: ['海水', '淡水', '泳池', '其他'],
    notes: '',
    notesLength: 0,
    storageMode: 'cloud',
    originalStorageMode: '',
    saving: false,
    errors: {
      location: '',
      date: '',
      endDate: '',
      time: '',
      bottle: '',
      waterTemp: '',
      maxDepth: '',
      freediveCount: '',
      duration: '',
      underwater: ''
    }
  },

  onLoad: function (options) {
    var system = wx.getWindowInfo
      ? wx.getWindowInfo()
      : wx.getSystemInfoSync();
    this._rpx = (system.windowWidth || 375) / 750;
    var now = format.getNowParts();
    var id = options && options.id
      ? decodeURIComponent(String(options.id))
      : '';
    var initialType =
      options && options.type === 'freedive' ? 'freedive' : 'scuba';

    this._id = id;
    this._sourceLocalId = '';
    var mode = id
      ? id.indexOf('local_') === 0
        ? 'local'
        : 'cloud'
      : storageMode.get('logs');
    this._bottleManual = false;
    this.setData({
      storageMode: mode,
      originalStorageMode: id ? mode : '',
      today: now.date,
      date: now.date,
      endDate: now.date,
      bottleCount: 3,
      diveSites: [emptyDiveSite()],
      startTime: '',
      diveType: initialType,
      isFreedive: initialType === 'freedive',
      isEdit: !!id,
      typeLocked: !!id,
      ready: !id
    });

    wx.setNavigationBarTitle({
      title: id ? '编辑潜水记录' : '记录新潜水'
    });

    if (id) {
      this.loadRecord(id);
    }
  },

  onStorageModeChange: function (event) {
    if (this.data.saving || this._submitting) {
      return;
    }
    var mode =
      event.currentTarget.dataset.mode === 'local' ? 'local' : 'cloud';
    if (mode === this.data.storageMode) {
      return;
    }
    this.setData({ storageMode: mode });
    storageMode.set('logs', mode);
  },

  loadRecord: function (id) {
    var self = this;
    this.setData({ loadError: '' });

    if (id.indexOf('local_') === 0) {
      var localRecord = localStore.get('logs', id);
      if (!localRecord) {
        this.setData({
          ready: true,
          loadError: '没有找到这条本地记录'
        });
        return;
      }
      this.fillRecord(localRecord);
      return;
    }

    wx.cloud
      .database()
      .collection(config.logsCollection)
      .doc(id)
      .get()
      .then(function (res) {
        self.fillRecord(res.data || {});
      })
      .catch(function (error) {
        self.setData({
          ready: true,
          loadError: cloudErrorMessage(error, '加载记录失败')
        });
      });
  },

  fillRecord: function (raw) {
    this._sourceLocalId = raw.sourceLocalId || '';
    var item = format.normalizeLog(raw);
    var type = item.diveType;
    var isFreedive = type === 'freedive';
    var longestDiveTime = Number(item.longestDiveTime) || 0;
    var underwaterTime = Number(item.underwaterTime) || 0;
    var notes = item.notes || '';
    var endDate = isFreedive
      ? item.diveDate || this.data.today
      : item.diveEndDate || item.diveDate || this.data.today;
    var sites =
      Array.isArray(item.diveSites) && item.diveSites.length
        ? item.diveSites.map(function (site) {
            return {
              key: emptyDiveSite().key,
              name: site.name || '',
              time: site.time || '',
              swipeOffset: 0
            };
          })
        : [emptyDiveSite()];
    this._bottleManual = true;

    this.setData({
      ready: true,
      typeLocked: true,
      diveType: type,
      isFreedive: isFreedive,
      storageMode:
        this._id && this._id.indexOf('local_') === 0 ? 'local' : 'cloud',
      originalStorageMode:
        this._id && this._id.indexOf('local_') === 0 ? 'local' : 'cloud',
      location: item.location || '',
      date: item.diveDate || this.data.today,
      endDate: endDate,
      startTime: item.startTime || '',
      diveSites: sites,
      bottleCount: item.bottleCount || 1,
      waterTemp:
        !isFreedive && item.waterTemp > 0 ? String(item.waterTemp) : '',
      maxDepth:
        isFreedive && item.maxDepth > 0 ? String(item.maxDepth) : '',
      freediveCount: isFreedive ? item.diveCount || 1 : 1,
      longestMinutes:
        isFreedive && longestDiveTime
          ? String(Math.floor(longestDiveTime / 60))
          : '',
      longestSeconds:
        isFreedive && longestDiveTime
          ? String(longestDiveTime % 60)
          : '',
      underwaterMinutes:
        isFreedive && underwaterTime
          ? String(Math.floor(underwaterTime / 60))
          : '',
      underwaterSeconds:
        isFreedive && underwaterTime
          ? String(underwaterTime % 60)
          : '',
      waterType: isFreedive ? item.waterType || '' : '',
      waterTypeIndex: isFreedive
        ? Math.max(
            0,
            ['海水', '淡水', '泳池', '其他'].indexOf(
              item.waterType || ''
            )
          )
        : 0,
      notes: notes,
      notesLength: notes.length
    });
  },

  onTypeSelect: function (event) {
    if (this.data.isEdit) {
      return;
    }
    var type =
      event.currentTarget.dataset.type === 'freedive'
        ? 'freedive'
        : 'scuba';
    this.setData({
      diveType: type,
      isFreedive: type === 'freedive',
      errors: {
        location: '',
        date: '',
        endDate: '',
        bottle: '',
        waterTemp: '',
        maxDepth: '',
        freediveCount: '',
        duration: '',
        underwater: ''
      }
    });
  },

  onLocationInput: function (event) {
    this.setData({
      location: event.detail.value,
      'errors.location': ''
    });
  },

  onDateChange: function (event) {
    var date = event.detail.value;
    var oldDate = this.data.date;
    var endDate = this.data.endDate;
    if (!endDate || endDate === oldDate || endDate < date) {
      endDate = date;
    }
    var patch = {
      date: date,
      endDate: endDate,
      'errors.date': '',
      'errors.endDate': ''
    };
    if (!this._bottleManual) {
      patch.bottleCount = defaultBottlesForRange(date, endDate);
    }
    this.setData(patch);
  },

  onEndDateChange: function (event) {
    var endDate = event.detail.value;
    var patch = {
      endDate: endDate,
      'errors.endDate': ''
    };
    if (!this._bottleManual) {
      patch.bottleCount = defaultBottlesForRange(this.data.date, endDate);
    }
    this.setData(patch);
  },

  onSiteNameInput: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var sites = this.data.diveSites.slice();
    if (!sites[index]) {
      return;
    }
    sites[index].name = event.detail.value;
    this.setData({ diveSites: sites });
  },

  onSiteTimeChange: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var sites = this.data.diveSites.slice();
    if (!sites[index]) {
      return;
    }
    sites[index].time = event.detail.value;
    this.setData({ diveSites: sites });
  },

  addDiveSite: function () {
    if (this.data.diveSites.length >= 20) {
      wx.showToast({ title: '最多添加 20 个潜点', icon: 'none' });
      return;
    }
    this.setData({
      diveSites: this.data.diveSites.concat([emptyDiveSite()])
    });
  },

  onSiteTouchStart: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var touch = event.touches && event.touches[0];
    if (!touch) {
      return;
    }
    var sites = this.data.diveSites.map(function (site, siteIndex) {
      if (siteIndex !== index && site.swipeOffset) {
        return Object.assign({}, site, { swipeOffset: 0 });
      }
      return site;
    });
    this.setData({ diveSites: sites });
    this._siteSwipe = {
      index: index,
      startX: touch.clientX,
      startY: touch.clientY,
      startOffset: this.data.diveSites[index].swipeOffset || 0,
      horizontal: false
    };
  },

  onSiteTouchMove: function (event) {
    var swipe = this._siteSwipe;
    var touch = event.touches && event.touches[0];
    if (!swipe || !touch) {
      return;
    }
    var dx = touch.clientX - swipe.startX;
    var dy = touch.clientY - swipe.startY;
    if (!swipe.horizontal) {
      if (Math.abs(dy) > Math.abs(dx)) {
        return;
      }
      if (Math.abs(dx) < 4) {
        return;
      }
      swipe.horizontal = true;
    }
    var maxOffset = -88 * (this._rpx || 0.5);
    var offset = Math.max(
      maxOffset,
      Math.min(0, swipe.startOffset + dx)
    );
    var patch = {};
    patch['diveSites[' + swipe.index + '].swipeOffset'] = offset;
    this.setData(patch);
  },

  onSiteTouchEnd: function () {
    var swipe = this._siteSwipe;
    this._siteSwipe = null;
    if (!swipe) {
      return;
    }
    var maxOffset = -88 * (this._rpx || 0.5);
    var sites = this.data.diveSites.slice();
    var site = sites[swipe.index];
    if (!site) {
      return;
    }
    site.swipeOffset = site.swipeOffset < maxOffset / 2 ? maxOffset : 0;
    this.setData({ diveSites: sites });
  },

  removeDiveSite: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var sites = this.data.diveSites.filter(function (site, siteIndex) {
      return siteIndex !== index;
    });
    this.setData({
      diveSites: sites.length ? sites : [emptyDiveSite()]
    });
  },

  onMaxDepthInput: function (event) {
    this.setData({
      maxDepth: event.detail.value,
      'errors.maxDepth': ''
    });
  },

  onFreediveCountInput: function (event) {
    this.setData({
      freediveCount: event.detail.value,
      'errors.freediveCount': ''
    });
  },

  onLongestMinutesInput: function (event) {
    this.setData({
      longestMinutes: event.detail.value,
      'errors.duration': ''
    });
  },

  onLongestSecondsInput: function (event) {
    this.setData({
      longestSeconds: event.detail.value,
      'errors.duration': ''
    });
  },

  onUnderwaterMinutesInput: function (event) {
    this.setData({
      underwaterMinutes: event.detail.value,
      'errors.underwater': ''
    });
  },

  onUnderwaterSecondsInput: function (event) {
    this.setData({
      underwaterSeconds: event.detail.value,
      'errors.underwater': ''
    });
  },

  onWaterTypeChange: function (event) {
    var index = Number(event.detail.value);
    this.setData({
      waterTypeIndex: index,
      waterType: this.data.waterTypeOptions[index] || ''
    });
  },

  onWaterTempInput: function (event) {
    this.setData({
      waterTemp: event.detail.value,
      'errors.waterTemp': ''
    });
  },

  onNotesInput: function (event) {
    var value = event.detail.value || '';
    this.setData({
      notes: value,
      notesLength: value.length
    });
  },

  decreaseBottle: function () {
    var next = Math.max(1, this.data.bottleCount - 1);
    this._bottleManual = true;
    this.setData({
      bottleCount: next,
      'errors.bottle': ''
    });
  },

  increaseBottle: function () {
    if (this.data.bottleCount >= 99) {
      wx.showToast({ title: '单次最多 99 瓶', icon: 'none' });
      return;
    }
    this._bottleManual = true;
    this.setData({
      bottleCount: this.data.bottleCount + 1,
      'errors.bottle': ''
    });
  },

  selectBottle: function (event) {
    var value = Number(event.currentTarget.dataset.value);
    if (!value) {
      return;
    }
    this._bottleManual = true;
    this.setData({
      bottleCount: value,
      'errors.bottle': ''
    });
  },

  validate: function () {
    var errors = {
      location: '',
      date: '',
      endDate: '',
      bottle: '',
      waterTemp: '',
      maxDepth: '',
      freediveCount: '',
      duration: '',
      underwater: ''
    };
    var isFreedive = this.data.isFreedive;
    var location = this.data.location.trim();
    if (!location) {
      errors.location = '请填写这次下潜的地点';
    } else if (location.length > 120) {
      errors.location = '地点最多 120 个字';
    }

    if (!this.data.date) {
      errors.date = '请选择下潜日期';
    } else if (this.data.date > this.data.today) {
      errors.date = '下潜日期不能晚于今天';
    }

    if (!isFreedive) {
      if (!this.data.endDate) {
        errors.endDate = '请选择结束日期';
      } else if (this.data.endDate < this.data.date) {
        errors.endDate = '结束日期不能早于开始日期';
      } else if (this.data.endDate > this.data.today) {
        errors.endDate = '结束日期不能晚于今天';
      }
    }

    if (!isFreedive) {
      var bottleCount = Number(this.data.bottleCount);
      if (
        !Number.isFinite(bottleCount) ||
        bottleCount < 1 ||
        bottleCount > 99
      ) {
        errors.bottle = '本次瓶数需在 1 到 99 之间';
      }
    }

    if (!isFreedive && String(this.data.waterTemp || '').trim()) {
      var waterTemp = Number(this.data.waterTemp);
      if (!Number.isFinite(waterTemp) || waterTemp < 0 || waterTemp > 45) {
        errors.waterTemp = '水温需在 0 到 45°C 之间';
      }
    }

    if (isFreedive) {
      var depth = Number(this.data.maxDepth);
      if (!Number.isFinite(depth) || depth <= 0 || depth > 300) {
        errors.maxDepth = '最大深度需在 0 到 300 米之间';
      }

      var diveCount = Number(this.data.freediveCount);
      if (
        !Number.isInteger(diveCount) ||
        diveCount < 1 ||
        diveCount > 99
      ) {
        errors.freediveCount = '潜水次数需在 1 到 99 之间';
      }

      var minutes = Number(this.data.longestMinutes || 0);
      var seconds = Number(this.data.longestSeconds || 0);
      if (
        !Number.isInteger(minutes) ||
        !Number.isInteger(seconds) ||
        minutes < 0 ||
        seconds < 0 ||
        seconds > 59
      ) {
        errors.duration = '单次最长时间格式不正确';
      } else if (minutes > 60) {
        errors.duration = '单次最长时间不能超过 60 分钟';
      }

      var underwaterMinutes = Number(this.data.underwaterMinutes || 0);
      var underwaterSeconds = Number(this.data.underwaterSeconds || 0);
      var underwaterTotal = underwaterMinutes * 60 + underwaterSeconds;
      if (
        !Number.isInteger(underwaterMinutes) ||
        !Number.isInteger(underwaterSeconds) ||
        underwaterMinutes < 0 ||
        underwaterSeconds < 0 ||
        underwaterSeconds > 59
      ) {
        errors.underwater = '水下时间格式不正确';
      } else if (underwaterMinutes > 60) {
        errors.underwater = '水下时间不能超过 60 分钟';
      } else if (
        underwaterTotal > 0 &&
        underwaterTotal < minutes * 60 + seconds
      ) {
        errors.underwater = '水下时间不能短于单次最长时间';
      }
    }

    this.setData({ errors: errors });

    var order = [
      'location',
      'date',
      'endDate',
      'bottle',
      'waterTemp',
      'maxDepth',
      'freediveCount',
      'duration',
      'underwater'
    ];
    for (var i = 0; i < order.length; i += 1) {
      if (errors[order[i]]) {
        return errors[order[i]];
      }
    }
    return '';
  },

  save: function () {
    var self = this;
    if (this.data.saving || this._submitting) {
      return;
    }

    var firstError = this.validate();
    if (firstError) {
      wx.showToast({ title: firstError, icon: 'none' });
      return;
    }

    var targetMode = this.data.storageMode;
    var currentMode = this._id
      ? this._id.indexOf('local_') === 0
        ? 'local'
        : 'cloud'
      : '';
    if (this.data.isEdit && currentMode && targetMode !== currentMode) {
      if (this._confirmingStorageSave) {
        return;
      }
      this._confirmingStorageSave = true;
      var toLocal = targetMode === 'local';
      wx.showModal({
        title: toLocal ? '改为本地保存？' : '改为云端保存？',
        content: toLocal
          ? '保存后会删除这条记录的云端版本，并改为只保存在本机。'
          : '保存后会把记录上传到云数据库，并移除本机版本。',
        confirmText: toLocal ? '保存到本地' : '上传到云端',
        confirmColor: '#0B3D48',
        success: function (res) {
          if (res.confirm) {
            self._saveNow();
          }
        },
        complete: function () {
          self._confirmingStorageSave = false;
        }
      });
      return;
    }
    this._saveNow();
  },

  _saveNow: function () {
    var self = this;
    if (this.data.saving || this._submitting) {
      return;
    }

    var firstError = this.validate();
    if (firstError) {
      wx.showToast({ title: firstError, icon: 'none' });
      return;
    }

    this._submitting = true;
    this.setData({ saving: true });

    var isFreedive = this.data.isFreedive;
    var sites = this.data.diveSites
      .filter(function (site) {
        return String(site.name || '').trim();
      })
      .map(function (site) {
        return {
          name: String(site.name || '').trim(),
          time: site.time || ''
        };
      });
    var primaryTime =
      !isFreedive && sites[0] ? sites[0].time || '' : '';
    var longestDiveTime =
      Number(this.data.longestMinutes || 0) * 60 +
      Number(this.data.longestSeconds || 0);
    var underwaterTime =
      Number(this.data.underwaterMinutes || 0) * 60 +
      Number(this.data.underwaterSeconds || 0);
    var sortTime =
      this.data.date +
      ' ' +
      (primaryTime ? primaryTime + ':00' : '00:00:00');

    var payload = {
      diveType: this.data.diveType,
      location: this.data.location.trim(),
      diveSites: isFreedive ? [] : sites,
      diveDate: this.data.date,
      diveEndDate: isFreedive
        ? ''
        : this.data.endDate || this.data.date,
      startTime: primaryTime,
      diveTime: sortTime,
      bottleCount: isFreedive ? 0 : Number(this.data.bottleCount),
      waterTemp:
        !isFreedive && String(this.data.waterTemp || '').trim()
          ? Number(this.data.waterTemp)
          : 0,
      maxDepth: isFreedive ? Number(this.data.maxDepth) : 0,
      diveCount: isFreedive ? Number(this.data.freediveCount) : 1,
      longestDiveTime: isFreedive ? longestDiveTime : 0,
      underwaterTime: isFreedive ? underwaterTime : 0,
      waterType: isFreedive ? this.data.waterType : '',
      notes: this.data.notes.trim()
    };

    function onSaved(message) {
      getApp().globalData.logsDirty = true;
      getApp().globalData.lastDiveType = payload.diveType;
      wx.showToast({
        title: message || (self.data.isEdit ? '已更新' : '已记录'),
        icon: 'success',
        duration: 900
      });
      setTimeout(function () {
        wx.navigateBack({
          fail: function () {
            wx.reLaunch({ url: '/pages/index/index' });
          }
        });
      }, 520);
    }

    var targetMode = this.data.storageMode;
    var currentId = this._id || '';
    var currentIsLocal = currentId.indexOf('local_') === 0;

    if (targetMode === 'local') {
      var fromCloud = this.data.isEdit && currentId && !currentIsLocal;
      var localSaved;
      if (this.data.isEdit && currentIsLocal) {
        localSaved = localStore.update('logs', currentId, payload);
      } else {
        localSaved = localStore.add('logs', payload);
      }
      if (!localSaved) {
        self._submitting = false;
        self.setData({ saving: false });
        wx.showModal({
          title: '保存失败',
          content: '本机存储空间不足，请清理后重试。',
          showCancel: false,
          confirmColor: '#0B3D48'
        });
        return;
      }

      if (fromCloud) {
        var newLocalId = localSaved._id;
        return wx.cloud
          .database()
          .collection(config.logsCollection)
          .doc(currentId)
          .remove()
          .then(function () {
            if (self._sourceLocalId) {
              localStore.remove('logs', self._sourceLocalId);
              self._sourceLocalId = '';
            }
            noteLogIdChange(currentId, newLocalId);
            self._id = newLocalId;
            onSaved('已转为本地保存');
          })
          .catch(function (error) {
            localStore.remove('logs', newLocalId);
            self._submitting = false;
            self.setData({ saving: false });
            wx.showModal({
              title: '保存失败',
              content: cloudErrorMessage(error, '请稍后重试'),
              showCancel: false,
              confirmColor: '#0B3D48'
            });
          });
        return;
      }

      onSaved();
      return;
    }

    var database = wx.cloud.database();
    var collection = database.collection(config.logsCollection);
    payload.updatedAt = database.serverDate();
    var fromLocal = this.data.isEdit && currentId && currentIsLocal;
    var action;
    if (this.data.isEdit && currentId && !currentIsLocal) {
      action = collection.doc(currentId).update({ data: payload });
    } else {
      payload.createdAt = database.serverDate();
      if (fromLocal) {
        payload.sourceLocalId = currentId;
      }
      action = collection.add({ data: payload });
    }

    return action
      .then(function (res) {
        if (fromLocal) {
          var oldLocalId = self._id;
          var newCloudId = res && res._id;
          if (!newCloudId) {
            throw new Error('云端未返回记录 ID');
          }
          localStore.remove('logs', oldLocalId);
          self._sourceLocalId = oldLocalId;
          noteLogIdChange(oldLocalId, newCloudId);
          self._id = newCloudId;
          onSaved('已转为云端保存');
          return;
        }
        onSaved();
      })
      .catch(function (error) {
        self._submitting = false;
        self.setData({ saving: false });
        wx.showModal({
          title: '保存失败',
          content: cloudErrorMessage(error, '请稍后重试'),
          showCancel: false,
          confirmColor: '#0B3D48'
        });
      });
  },

  retryLoad: function () {
    if (this._id) {
      this.setData({ ready: false });
      this.loadRecord(this._id);
    }
  }
});
