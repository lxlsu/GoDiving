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

var DRAFT_STORAGE_KEY = 'log_edit_drafts_v1';
var MAX_DRAFTS = 12;

function readDrafts() {
  try {
    var value = wx.getStorageSync(DRAFT_STORAGE_KEY);
    return value && typeof value === 'object' && !Array.isArray(value)
      ? value
      : {};
  } catch (error) {
    return {};
  }
}

function writeDrafts(drafts) {
  try {
    wx.setStorageSync(DRAFT_STORAGE_KEY, drafts);
    return true;
  } catch (error) {
    return false;
  }
}

function blankErrors() {
  return {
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
  };
}

function isCloudFileId(value) {
  return typeof value === 'string' && value.indexOf('cloud://') === 0;
}

function isLocalSavedPath(value) {
  return (
    typeof value === 'string' &&
    (value.indexOf('wxfile://store') === 0 ||
      value.indexOf('wxfile://usr') === 0 ||
      value.indexOf('http://usr') === 0)
  );
}

function photoExtension(path) {
  var match = /\.([a-zA-Z0-9]+)(?:\?|$)/.exec(String(path || ''));
  return match ? match[1].toLowerCase() : 'jpg';
}

function compressPhoto(path) {
  return new Promise(function (resolve) {
    if (!wx.compressImage) {
      resolve(path);
      return;
    }
    wx.compressImage({
      src: path,
      quality: 80,
      success: function (res) {
        resolve((res && res.tempFilePath) || path);
      },
      fail: function () {
        resolve(path);
      }
    });
  });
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
    hasPreviousDive: false,
    previousDiveLabel: '',
    planId: '',
    planTitle: '',
    photos: [],
    quickCollapsed: true,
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
    var prefillLocation =
      options && options.location
        ? decodeURIComponent(String(options.location))
        : '';
    var prefillPlanId =
      options && options.planId
        ? decodeURIComponent(String(options.planId))
        : '';
    var prefillPlanTitle =
      options && options.planTitle
        ? decodeURIComponent(String(options.planTitle))
        : '';
    var prefillDate =
      options && options.date
        ? decodeURIComponent(String(options.date))
        : '';
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(prefillDate) ||
      prefillDate > now.date
    ) {
      prefillDate = now.date;
    }

    this._id = id;
    this._sourceLocalId = '';
    this._draftKey = '';
    this._draftChecked = false;
    this._previousDive = null;
    this._storedPhotoSources = [];
    this._storedPhotoMode = '';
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
      date: prefillDate,
      endDate: prefillDate,
      bottleCount: 3,
      diveSites: [emptyDiveSite()],
      startTime: '',
      diveType: initialType,
      isFreedive: initialType === 'freedive',
      location: prefillLocation,
      planId: prefillPlanId,
      planTitle: prefillPlanTitle,
      quickCollapsed: !id,
      isEdit: !!id,
      typeLocked: !!id,
      ready: !id
    });

    wx.setNavigationBarTitle({
      title: id ? '编辑潜水记录' : '记录新潜水'
    });

    if (id) {
      this.loadRecord(id);
    } else {
      this.loadPreviousDive();
      this.checkDraft();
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

  loadPreviousDive: function () {
    if (this.data.isEdit) {
      return;
    }
    var app = getApp();
    var globalData = (app && app.globalData) || {};
    var latestLogs = globalData.latestLogs || {};
    var latest = latestLogs[this.data.diveType];
    if (!latest) {
      this._previousDive = null;
      this.setData({
        hasPreviousDive: false,
        previousDiveLabel: ''
      });
      return;
    }
    var previous = format.decorateLog(latest);
    this._previousDive = previous;
    var label = [previous.dateLabel, previous.displayLocation]
      .filter(Boolean)
      .join(' · ');
    this.setData({
      hasPreviousDive: true,
      previousDiveLabel: label || '上一次潜水'
    });
  },

  copyPreviousDive: function () {
    var previous = this._previousDive;
    if (!previous || this.data.isEdit) {
      return;
    }
    var isFreedive = this.data.isFreedive;
    var previousSites = Array.isArray(previous.diveSites)
      ? previous.diveSites
      : [];
    var sites = previousSites.length
      ? previousSites.map(function (site) {
          var item = emptyDiveSite();
          item.name = site.name || '';
          item.time = site.time || '';
          return item;
        })
      : [emptyDiveSite()];
    var longestSeconds = Number(previous.longestDiveTime) || 0;
    var underwaterSeconds = Number(previous.underwaterTime) || 0;
    var waterType = isFreedive ? previous.waterType || '' : '';
    var waterTemp = Number(previous.waterTemp) || 0;
    var maxDepth = Number(previous.maxDepth) || 0;
    var notes = previous.notes || '';
    var today = format.getNowParts().date;

    this._bottleManual = true;
    this.setData({
      location: previous.location || '',
      date: today,
      endDate: today,
      startTime: previous.startTime || '',
      diveSites: sites,
      bottleCount: isFreedive
        ? this.data.bottleCount
        : Number(previous.bottleCount) || 3,
      waterTemp: !isFreedive && waterTemp > 0 ? String(waterTemp) : '',
      maxDepth: isFreedive && maxDepth > 0 ? String(maxDepth) : '',
      freediveCount: isFreedive ? previous.diveCount || 1 : 1,
      longestMinutes:
        isFreedive && longestSeconds
          ? String(Math.floor(longestSeconds / 60))
          : '',
      longestSeconds:
        isFreedive && longestSeconds
          ? String(longestSeconds % 60)
          : '',
      underwaterMinutes:
        isFreedive && underwaterSeconds
          ? String(Math.floor(underwaterSeconds / 60))
          : '',
      underwaterSeconds:
        isFreedive && underwaterSeconds
          ? String(underwaterSeconds % 60)
          : '',
      waterType: waterType,
      waterTypeIndex: Math.max(
        0,
        this.data.waterTypeOptions.indexOf(waterType)
      ),
      notes: notes,
      notesLength: notes.length,
      errors: blankErrors()
    });
    this.removeDraft(this.getDraftKey());
    wx.showToast({ title: '已复制上一潜', icon: 'none' });
  },

  toggleQuickForm: function () {
    if (this.data.isEdit) {
      return;
    }
    this.setData({ quickCollapsed: !this.data.quickCollapsed });
  },

  pickPhotoPaths: function (count) {
    return new Promise(function (resolve, reject) {
      if (wx.chooseMedia) {
        wx.chooseMedia({
          count: count,
          mediaType: ['image'],
          sourceType: ['album', 'camera'],
          sizeType: ['compressed'],
          success: function (res) {
            resolve(
              (res.tempFiles || []).map(function (file) {
                return file.tempFilePath;
              })
            );
          },
          fail: reject
        });
        return;
      }
      wx.chooseImage({
        count: count,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
        success: function (res) {
          resolve(res.tempFilePaths || []);
        },
        fail: reject
      });
    });
  },

  chooseLogPhotos: function () {
    var self = this;
    var remain = 9 - (this.data.photos || []).length;
    if (remain <= 0) {
      wx.showToast({ title: '每潜最多 9 张照片', icon: 'none' });
      return;
    }
    this.pickPhotoPaths(remain)
      .then(function (paths) {
        var compressed = [];
        var chain = Promise.resolve();
        (paths || []).forEach(function (path) {
          chain = chain.then(function () {
            return compressPhoto(path).then(function (result) {
              compressed.push(result);
            });
          });
        });
        return chain.then(function () {
          return compressed;
        });
      })
      .then(function (paths) {
        if (!paths.length) {
          return;
        }
        self.setData({
          photos: (self.data.photos || []).concat(paths).slice(0, 9)
        });
      })
      .catch(function (error) {
        var message = (error && error.errMsg) || '打开相册失败';
        if (message.indexOf('cancel') > -1) {
          return;
        }
        if (
          message.indexOf('privacy') > -1 ||
          message.indexOf('auth deny') > -1 ||
          message.indexOf('authorize') > -1
        ) {
          message = '请允许访问相册或相机后重试。';
        }
        wx.showModal({
          title: '无法选择照片',
          content: message,
          showCancel: false,
          confirmColor: '#0B3D48'
        });
      });
  },

  removeLogPhoto: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var photos = (this.data.photos || []).filter(function (photo, photoIndex) {
      return photoIndex !== index;
    });
    this.setData({ photos: photos });
  },

  previewLogPhoto: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var photos = this.data.photos || [];
    if (!photos.length) {
      return;
    }
    wx.previewImage({
      urls: photos,
      current: photos[index] || photos[0]
    });
  },

  saveLocalPhoto: function (path) {
    return new Promise(function (resolve, reject) {
      if (!wx.getFileSystemManager) {
        reject({ errMsg: '当前环境无法保存本机照片' });
        return;
      }
      wx.getFileSystemManager().saveFile({
        tempFilePath: path,
        success: function (res) {
          resolve(res.savedFilePath);
        },
        fail: reject
      });
    });
  },

  downloadCloudPhoto: function (fileID) {
    return new Promise(function (resolve, reject) {
      wx.cloud.downloadFile({
        fileID: fileID,
        success: function (res) {
          resolve(res.tempFilePath);
        },
        fail: reject
      });
    });
  },

  uploadCloudPhoto: function (path) {
    return new Promise(function (resolve, reject) {
      var cloudPath =
        'log-photos/' +
        Date.now() +
        '-' +
        Math.random().toString(36).slice(2, 10) +
        '.' +
        photoExtension(path);
      wx.cloud.uploadFile({
        cloudPath: cloudPath,
        filePath: path,
        success: function (res) {
          if (!res || !res.fileID) {
            reject({ errMsg: '云端未返回照片地址' });
            return;
          }
          resolve(res.fileID);
        },
        fail: reject
      });
    });
  },

  preparePhotos: function (targetMode, currentId) {
    var self = this;
    var photos = (this.data.photos || []).slice(0, 9);
    if (!photos.length) {
      return Promise.resolve([]);
    }
    var stored = {};
    (this._storedPhotoSources || []).forEach(function (source) {
      stored[source] = true;
    });
    var storedMode =
      this._storedPhotoMode ||
      (currentId
        ? currentId.indexOf('local_') === 0
          ? 'local'
          : 'cloud'
        : '');
    var result = [];
    var chain = Promise.resolve();

    photos.forEach(function (photo) {
      chain = chain.then(function () {
        var isStored = Boolean(stored[photo]);
        if (isStored && storedMode === targetMode) {
          result.push(photo);
          return null;
        }
        if (targetMode === 'local') {
          if (isStored && storedMode === 'local') {
            result.push(photo);
            return null;
          }
          if (isLocalSavedPath(photo)) {
            result.push(photo);
            return null;
          }
          var source = isCloudFileId(photo)
            ? self.downloadCloudPhoto(photo)
            : Promise.resolve(photo);
          return source
            .then(function (path) {
              return self.saveLocalPhoto(path);
            })
            .then(function (savedPath) {
              result.push(savedPath);
            });
        }
        if (isStored && storedMode === 'cloud') {
          result.push(photo);
          return null;
        }
        if (isCloudFileId(photo)) {
          result.push(photo);
          return null;
        }
        return self.uploadCloudPhoto(photo).then(function (fileID) {
          result.push(fileID);
        });
      });
    });

    return chain.then(function () {
      return result;
    });
  },

  getDraftKey: function () {
    if (this.data.isEdit && this._id) {
      return 'record:' + this._id;
    }
    return 'new:' + this.data.diveType;
  },

  collectDraft: function () {
    return {
      savedAt: Date.now(),
      diveType: this.data.diveType,
      location: this.data.location,
      date: this.data.date,
      endDate: this.data.endDate,
      startTime: this.data.startTime,
      bottleCount: this.data.bottleCount,
      diveSites: (this.data.diveSites || []).map(function (site) {
        return { name: site.name || '', time: site.time || '' };
      }),
      waterTemp: this.data.waterTemp,
      maxDepth: this.data.maxDepth,
      freediveCount: this.data.freediveCount,
      longestMinutes: this.data.longestMinutes,
      longestSeconds: this.data.longestSeconds,
      underwaterMinutes: this.data.underwaterMinutes,
      underwaterSeconds: this.data.underwaterSeconds,
      waterType: this.data.waterType,
      notes: this.data.notes,
      storageMode: this.data.storageMode,
      bottleManual: Boolean(this._bottleManual),
      planId: this.data.planId || '',
      planTitle: this.data.planTitle || '',
      photos: (this.data.photos || []).slice(0, 9),
      photoStored: (this._storedPhotoSources || []).slice(),
      photoStoredMode: this._storedPhotoMode || ''
    };
  },

  saveDraft: function () {
    var key = this.getDraftKey();
    var drafts = readDrafts();
    drafts[key] = this.collectDraft();
    var keys = Object.keys(drafts).sort(function (a, b) {
      return (drafts[b].savedAt || 0) - (drafts[a].savedAt || 0);
    });
    keys.slice(MAX_DRAFTS).forEach(function (oldKey) {
      delete drafts[oldKey];
    });
    var saved = writeDrafts(drafts);
    if (saved) {
      this._draftKey = key;
    }
    return saved;
  },

  removeDraft: function (key) {
    if (!key) {
      return;
    }
    var drafts = readDrafts();
    if (Object.prototype.hasOwnProperty.call(drafts, key)) {
      delete drafts[key];
      writeDrafts(drafts);
    }
    if (this._draftKey === key) {
      this._draftKey = '';
    }
  },

  clearCurrentDraft: function () {
    if (!this._draftKey) {
      return;
    }
    if (
      this._draftKey.indexOf('new:') === 0 &&
      this._draftKey !== 'new:' + this.data.diveType
    ) {
      return;
    }
    this.removeDraft(this._draftKey);
  },

  showSaveFailure: function (content) {
    var draftSaved = this.saveDraft();
    wx.showModal({
      title: '保存失败',
      content:
        content +
        (draftSaved
          ? '\n\n当前内容已自动暂存为本机草稿，下次打开记录页可以恢复。'
          : ''),
      showCancel: false,
      confirmColor: '#0B3D48'
    });
  },

  checkDraft: function () {
    if (this._draftChecked) {
      return;
    }
    this._draftChecked = true;
    var key = this.getDraftKey();
    var drafts = readDrafts();
    var draft = drafts[key];
    if (!draft) {
      return;
    }
    var self = this;
    this._draftKey = key;
    wx.showModal({
      title: '恢复上次草稿？',
      content: '上次保存失败时，已在本机保留填写内容。',
      confirmText: '恢复',
      cancelText: '放弃',
      confirmColor: '#0B3D48',
      success: function (res) {
        if (res.confirm) {
          self.applyDraft(draft);
        } else {
          self.removeDraft(key);
        }
      }
    });
  },

  applyDraft: function (draft) {
    var diveType = draft.diveType || this.data.diveType;
    var isFreedive = diveType === 'freedive';
    var siteSource = Array.isArray(draft.diveSites) ? draft.diveSites : [];
    var sites = siteSource.length
      ? siteSource.map(function (site) {
          var item = emptyDiveSite();
          item.name = site.name || '';
          item.time = site.time || '';
          return item;
        })
      : [emptyDiveSite()];
    var notes = draft.notes || '';
    var waterType = isFreedive ? draft.waterType || '' : '';
    var waterTypeIndex = Math.max(
      0,
      this.data.waterTypeOptions.indexOf(waterType)
    );
    this._bottleManual = Boolean(draft.bottleManual);
    this._storedPhotoSources = Array.isArray(draft.photoStored)
      ? draft.photoStored.slice()
      : [];
    this._storedPhotoMode = draft.photoStoredMode || '';
    this.setData({
      ready: true,
      diveType: diveType,
      isFreedive: isFreedive,
      location: draft.location || '',
      date: draft.date || this.data.date,
      endDate: draft.endDate || draft.date || this.data.endDate,
      startTime: draft.startTime || '',
      bottleCount:
        draft.bottleCount !== undefined && draft.bottleCount !== null
          ? Number(draft.bottleCount)
          : this.data.bottleCount,
      diveSites: sites,
      waterTemp: draft.waterTemp || '',
      maxDepth: draft.maxDepth || '',
      freediveCount: draft.freediveCount || 1,
      longestMinutes: draft.longestMinutes || '',
      longestSeconds: draft.longestSeconds || '',
      underwaterMinutes: draft.underwaterMinutes || '',
      underwaterSeconds: draft.underwaterSeconds || '',
      waterType: waterType,
      waterTypeIndex: waterTypeIndex,
      notes: notes,
      notesLength: notes.length,
      storageMode: draft.storageMode || this.data.storageMode,
      planId: draft.planId || this.data.planId || '',
      planTitle: draft.planTitle || this.data.planTitle || '',
      photos: Array.isArray(draft.photos)
        ? draft.photos.slice(0, 9)
        : this.data.photos,
      quickCollapsed: false,
      errors: blankErrors()
    });
    wx.showToast({ title: '已恢复草稿', icon: 'none' });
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
    this._storedPhotoSources = item.photos.slice();
    this._storedPhotoMode =
      this._id && this._id.indexOf('local_') === 0 ? 'local' : 'cloud';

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
      notesLength: notes.length,
      planId: item.planId || '',
      planTitle: item.planTitle || '',
      photos: item.photos.slice(),
      quickCollapsed: false
    });
    this.checkDraft();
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
      errors: blankErrors()
    });
    this.loadPreviousDive();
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
      if (this.data.quickCollapsed) {
        this.setData({ quickCollapsed: false });
      }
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
      if (this.data.quickCollapsed) {
        this.setData({ quickCollapsed: false });
      }
      wx.showToast({ title: firstError, icon: 'none' });
      return;
    }

    this._submitting = true;
    this.setData({ saving: true });

    var targetMode = this.data.storageMode;
    var currentId = this._id || '';
    return this.preparePhotos(targetMode, currentId)
      .then(function (photos) {
        return self._saveRecordWithPhotos(photos);
      })
      .catch(function (error) {
        self._submitting = false;
        self.setData({ saving: false });
        self.showSaveFailure(
          cloudErrorMessage(error, '照片处理失败，请稍后重试')
        );
      });
  },

  _saveRecordWithPhotos: function (photos) {
    var self = this;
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
      notes: this.data.notes.trim(),
      photos: photos || [],
      planId: this.data.planId || '',
      planTitle:
        this.data.planTitle ||
        (this.data.planId ? this.data.location.trim() : '')
    };

    function onSaved(message) {
      self.clearCurrentDraft();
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
        self.showSaveFailure('本机存储空间不足，请清理后重试。');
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
            self.showSaveFailure(
              cloudErrorMessage(error, '请稍后重试')
            );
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
        self.showSaveFailure(
          cloudErrorMessage(error, '请稍后重试')
        );
      });
  },

  retryLoad: function () {
    if (this._id) {
      this.setData({ ready: false });
      this.loadRecord(this._id);
    }
  }
});
