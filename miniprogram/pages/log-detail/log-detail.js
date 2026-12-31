var config = require('../../config');
var format = require('../../utils/format');
var localStore = require('../../utils/local-store');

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
  if (raw.indexOf('document not exists') > -1) {
    return '这条潜水记录不存在';
  }
  return raw;
}

Page({
  data: {
    loading: true,
    error: '',
    log: null,
    isLocal: false,
    deleting: false
  },

  onLoad: function (options) {
    this._id = options && options.id
      ? decodeURIComponent(String(options.id))
      : '';
    this.load();
  },

  onShow: function () {
    var globalData = getApp().globalData || {};
    var idChanged = false;
    if (
      globalData.logIdMap &&
      this._id &&
      globalData.logIdMap[this._id]
    ) {
      var oldId = this._id;
      this._id = globalData.logIdMap[oldId];
      delete globalData.logIdMap[oldId];
      idChanged = true;
    }
    if ((this._shownOnce || idChanged) && this._id) {
      this.load(true);
    }
    this._shownOnce = true;
  },

  onPullDownRefresh: function () {
    this.load(true, true);
  },

  load: function (silent, fromPullDown) {
    var self = this;
    if (!this._id) {
      this.setData({ loading: false, error: '缺少记录编号' });
      return;
    }
    if (!silent) {
      this.setData({ loading: true, error: '' });
    }

    if (this._id.indexOf('local_') === 0) {
      var localRecord = localStore.get('logs', this._id);
      if (!localRecord) {
        this.setData({
          loading: false,
          error: '没有找到这条本地记录'
        });
      } else {
        var localItem = Object.assign({}, localRecord, {
          id: localRecord._id
        });
        var localLog = format.decorateLog(localItem);
        localLog.createdLabel = format.formatTimestamp(localRecord.createdAt);
        this.setData({
          loading: false,
          error: '',
          isLocal: true,
          log: localLog
        });
      }
      if (fromPullDown) {
        wx.stopPullDownRefresh();
      }
      return;
    }

    wx.cloud
      .database()
      .collection(config.logsCollection)
      .doc(this._id)
      .get()
      .then(function (res) {
        var item = Object.assign({}, res.data || {}, {
          id: (res.data && res.data._id) || self._id
        });
        var log = format.decorateLog(item);
        log.createdLabel = format.formatTimestamp(item.createdAt);
        self.setData({
          loading: false,
          error: '',
          isLocal: false,
          log: log
        });
      })
      .catch(function (error) {
        self.setData({
          loading: false,
          error: cloudErrorMessage(error, '加载记录失败')
        });
      })
      .then(function () {
        if (fromPullDown) {
          wx.stopPullDownRefresh();
        }
      });
  },

  retry: function () {
    this.load();
  },

  previewPhoto: function (event) {
    var photos =
      this.data.log && Array.isArray(this.data.log.photos)
        ? this.data.log.photos
        : [];
    if (!photos.length) {
      return;
    }
    var index = Number(event.currentTarget.dataset.index);
    wx.previewImage({
      urls: photos,
      current: photos[index] || photos[0]
    });
  },

  openPlan: function () {
    var log = this.data.log;
    if (!log || !log.planId) {
      return;
    }
    wx.navigateTo({
      url: '/pages/plan/plan?id=' + encodeURIComponent(log.planId)
    });
  },

  goEdit: function () {
    wx.navigateTo({
      url:
        '/pages/log-edit/log-edit?id=' +
        encodeURIComponent(this._id)
    });
  },

  remove: function () {
    var self = this;
    if (this.data.deleting) {
      return;
    }

    wx.showModal({
      title: '删除这条潜水记录？',
      content: '地点、时间与瓶数将从保存位置永久删除，且无法恢复。',
      confirmText: '删除',
      confirmColor: '#A4563F',
      cancelText: '保留',
      success: function (res) {
        if (!res.confirm) {
          return;
        }
        self.setData({ deleting: true });

        if (self._id.indexOf('local_') === 0) {
          localStore.remove('logs', self._id);
          getApp().globalData.logsDirty = true;
          wx.showToast({ title: '已删除', icon: 'success', duration: 900 });
          setTimeout(function () {
            wx.navigateBack({
              fail: function () {
                wx.reLaunch({ url: '/pages/index/index' });
              }
            });
          }, 520);
          return;
        }

        wx.cloud
          .database()
          .collection(config.logsCollection)
          .doc(self._id)
          .remove()
          .then(function () {
            getApp().globalData.logsDirty = true;
            wx.showToast({ title: '已删除', icon: 'success', duration: 900 });
            setTimeout(function () {
              wx.navigateBack({
                fail: function () {
                  wx.reLaunch({ url: '/pages/index/index' });
                }
              });
            }, 520);
          })
          .catch(function (error) {
            self.setData({ deleting: false });
            wx.showModal({
              title: '删除失败',
              content: cloudErrorMessage(error, '请稍后重试'),
              showCancel: false,
              confirmColor: '#0B3D48'
            });
          });
      }
    });
  }
});
