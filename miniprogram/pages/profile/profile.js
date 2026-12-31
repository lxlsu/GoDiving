var config = require('../../config');
var format = require('../../utils/format');
var statsUtil = require('../../utils/stats');
var localStore = require('../../utils/local-store');
var storageMode = require('../../utils/storage-mode');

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

  return loadPage(0);
}

function fetchTotalBottles() {
  return fetchAllLogs()
    .catch(function () {
      return [];
    })
    .then(function (items) {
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
      var all = cloudList.concat(localList);
      var logs = all.map(format.normalizeLog);
      return statsUtil.computeDiveStats(logs).scuba.totalBottles;
    });
}

var EQUIPMENT_FIELDS = [
  { key: 'mask', label: '面镜', placeholder: '品牌 / 型号 / 度数' },
  { key: 'snorkel', label: '呼吸管', placeholder: '品牌 / 型号' },
  { key: 'fins', label: '脚蹼', placeholder: '品牌 / 尺码' },
  { key: 'suit', label: '湿衣 / 干衣', placeholder: '品牌 / 厚度 / 尺码' },
  { key: 'bcd', label: 'BCD', placeholder: '品牌 / 尺码' },
  { key: 'regulator', label: '调节器', placeholder: '品牌 / 型号' },
  { key: 'computer', label: '电脑表', placeholder: '品牌 / 型号' },
  { key: 'boots', label: '潜水靴', placeholder: '尺码 / 品牌' },
  { key: 'other', label: '其他装备', placeholder: '手电、象拔、相机等' }
];

function emptyEquipment() {
  var equipment = {};
  EQUIPMENT_FIELDS.forEach(function (field) {
    equipment[field.key] = '';
  });
  return equipment;
}

function emptyEquipmentMeta() {
  var meta = {};
  EQUIPMENT_FIELDS.forEach(function (field) {
    meta[field.key] = {
      owned: false,
      carry: false,
      configured: false
    };
  });
  return meta;
}

function isRentalItem(meta, key) {
  var item = meta && meta[key];
  return Boolean(item && item.configured && !item.owned);
}

function buildEquipmentMeta(profile, equipment) {
  var meta = emptyEquipmentMeta();

  if (profile.equipmentMeta) {
    EQUIPMENT_FIELDS.forEach(function (field) {
      var item = profile.equipmentMeta[field.key];
      if (item) {
        meta[field.key] = {
          owned: Boolean(item.owned),
          carry: Boolean(item.carry),
          configured:
            item.configured !== undefined
              ? Boolean(item.configured)
              : Boolean(item.owned || item.carry)
        };
      }
    });
    return meta;
  }

  EQUIPMENT_FIELDS.forEach(function (field) {
    if (equipment[field.key]) {
      meta[field.key] = {
        owned: true,
        carry: true,
        configured: true
      };
    }
  });

  if (profile.rentalGear) {
    ['mask', 'snorkel', 'fins', 'suit', 'bcd', 'regulator', 'boots'].forEach(
      function (key) {
        var value = profile.rentalGear[key];
        if (!value) {
          return;
        }
        if (!equipment[key]) {
          equipment[key] = value;
        }
        meta[key] = {
          owned: false,
          carry: true,
          configured: true
        };
      }
    );
    if (profile.rentalGear.note && !equipment.other) {
      equipment.other = profile.rentalGear.note;
    }
  }

  return meta;
}

function numberValue(value) {
  var number = Number(value);
  return isFinite(number) && number >= 0 ? number : 0;
}

function emptyValue(value) {
  return value === undefined || value === null || value === '' ? '—' : value;
}

function customFieldKey() {
  return 'custom-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
}

function currentTimeLabel() {
  var now = new Date();
  var hour = now.getHours();
  var minute = now.getMinutes();
  return (
    (hour < 10 ? '0' + hour : hour) +
    ':' +
    (minute < 10 ? '0' + minute : minute)
  );
}

function equipmentNames(equipment, meta) {
  var names = [];
  EQUIPMENT_FIELDS.forEach(function (field) {
    var item = meta && meta[field.key];
    var value = equipment && equipment[field.key];
    if (!item || !item.owned || !value) {
      return;
    }
    if (field.key === 'other') {
      names.push('其他装备（' + value + '）');
    } else {
      names.push(field.label);
    }
  });
  return names.join('、');
}

function rentalEquipmentSummary(equipment, meta) {
  var parts = [];
  EQUIPMENT_FIELDS.forEach(function (field) {
    if (!isRentalItem(meta, field.key)) {
      return;
    }
    var value = equipment && equipment[field.key];
    parts.push(value ? field.label + ' ' + value : field.label);
  });
  return parts.join('、') || 'No';
}

function hasRentalItems(meta) {
  return EQUIPMENT_FIELDS.some(function (field) {
    return isRentalItem(meta, field.key);
  });
}

function summarizeEquipment(meta) {
  var owned = 0;
  var rental = 0;
  EQUIPMENT_FIELDS.forEach(function (field) {
    var item = meta && meta[field.key];
    if (!item || !item.configured) {
      return;
    }
    if (item.owned) {
      owned += 1;
    } else {
      rental += 1;
    }
  });
  return { owned: owned, rental: rental };
}

Page({
  data: {
    loading: true,
    loadError: '',
    profileId: '',
    equipmentFields: EQUIPMENT_FIELDS,
    equipment: emptyEquipment(),
    equipmentMeta: emptyEquipmentMeta(),
    equipmentSummary: { owned: 0, rental: 0 },
    customFields: [],
    passportName: '',
    pinyin: '',
    heightCm: '',
    weightKg: '',
    isMyopic: false,
    myopiaDegree: '',
    footSize: '',
    weightBeltKg: '',
    diverLevel: '',
    certificationNumber: '',
    diveBottles: '',
    lastDiveDate: '',
    lastDiveLocation: '',
    today: '',
    saving: false,
    manualSaving: false,
    exporting: false,
    autoSaveStatus: '',
    lastSavedLabel: '',
    storageMode: 'cloud'
  },

  onLoad: function () {
    var now = new Date();
    var month = now.getMonth() + 1;
    var day = now.getDate();
    var today =
      now.getFullYear() +
      '-' +
      (month < 10 ? '0' + month : month) +
      '-' +
      (day < 10 ? '0' + day : day);
    this.setData({
      today: today,
      storageMode: storageMode.get('profile')
    });
    this.loadProfile();
  },

  onStorageModeChange: function (event) {
    var mode =
      event.currentTarget.dataset.mode === 'local' ? 'local' : 'cloud';
    if (mode === this.data.storageMode) {
      return;
    }
    if (
      mode === 'cloud' &&
      this._profileId &&
      this._profileId.indexOf('local_') === 0
    ) {
      this._profileId = '';
    }
    this.setData({ storageMode: mode });
    storageMode.set('profile', mode);
    this.scheduleAutoSave();
  },

  loadProfile: function () {
    var self = this;

    if (this.data.storageMode === 'local') {
      var localProfile = localStore.getProfile();
      if (localProfile) {
        this.applyProfile(localProfile);
      } else {
        this.setData({ loading: false });
        this.fillDefaultBottles();
      }
      return;
    }

    wx.cloud
      .database()
      .collection(config.diverProfilesCollection)
      .limit(1)
      .get()
      .then(function (res) {
        var profile = res.data && res.data[0];
        if (!profile) {
          self.setData({ loading: false });
          self.fillDefaultBottles();
          return;
        }
        self.applyProfile(profile);
      })
      .catch(function (error) {
        var message =
          (error && (error.errMsg || error.message)) ||
          '读取潜水档案失败';
        if (message.indexOf('collection not exists') > -1) {
          message =
            '云数据库集合不存在，请先创建 ' +
            config.diverProfilesCollection +
            ' 集合';
        }
        self.setData({ loading: false, loadError: message });
        self.fillDefaultBottles();
      });
  },

  applyProfile: function (profile) {
    var savedBottles = Number(profile.diveBottles) || 0;
    var equipment = Object.assign(
      emptyEquipment(),
      profile.equipment || {}
    );
    var equipmentMeta = buildEquipmentMeta(profile, equipment);
    this._profileId = profile._id;
    this.setData({
      loading: false,
      profileId: profile._id,
      storageMode:
        profile.storageMode === 'local' ||
        profile._id === 'local_profile' ||
        (this._profileId && this._profileId.indexOf('local_') === 0)
          ? 'local'
          : 'cloud',
      passportName: profile.passportName || '',
      pinyin: profile.pinyin || '',
      heightCm:
        profile.heightCm !== undefined ? String(profile.heightCm) : '',
      weightKg:
        profile.weightKg !== undefined ? String(profile.weightKg) : '',
      isMyopic: Boolean(profile.isMyopic),
      myopiaDegree: profile.myopiaDegree || '',
      footSize:
        profile.footSize !== undefined ? String(profile.footSize) : '',
      weightBeltKg:
        profile.weightBeltKg !== undefined
          ? String(profile.weightBeltKg)
          : '',
      diverLevel: profile.diverLevel || '',
      certificationNumber: profile.certificationNumber || '',
      diveBottles: savedBottles > 0 ? String(savedBottles) : '',
      lastDiveDate: profile.lastDiveDate || '',
      lastDiveLocation: profile.lastDiveLocation || '',
      equipment: equipment,
      equipmentMeta: equipmentMeta,
      equipmentSummary: summarizeEquipment(equipmentMeta),
      customFields: Array.isArray(profile.customFields)
        ? profile.customFields.map(function (field) {
            return {
              key: customFieldKey(),
              label: field.label || '',
              value: field.value || ''
            };
          })
        : []
    });
    if (savedBottles <= 0) {
      this.fillDefaultBottles();
    }
  },

  fillDefaultBottles: function () {
    var self = this;
    fetchTotalBottles().then(function (totalBottles) {
      if (totalBottles > 0 && !self.data.diveBottles) {
        self.setData({ diveBottles: String(totalBottles) });
        self.scheduleAutoSave();
      }
    });
  },

  scheduleAutoSave: function () {
    var self = this;
    this._dirty = true;
    if (this._saving) {
      this._pendingSave = true;
    }
    if (this._autoSaveTimer) {
      clearTimeout(this._autoSaveTimer);
    }
    this._autoSaveTimer = setTimeout(function () {
      self._autoSaveTimer = null;
      self.save({ silent: true });
    }, 800);
  },

  onHide: function () {
    if (this._autoSaveTimer) {
      clearTimeout(this._autoSaveTimer);
      this._autoSaveTimer = null;
    }
    if (this._dirty && !this._saving) {
      this.save({ silent: true });
    }
  },

  onFieldInput: function (event) {
    var field = event.currentTarget.dataset.field;
    if (!field) {
      return;
    }
    var patch = {};
    patch[field] = event.detail.value;
    this.setData(patch);
    this.scheduleAutoSave();
  },

  onEquipmentInput: function (event) {
    var key = event.currentTarget.dataset.key;
    if (!key) {
      return;
    }
    var equipment = Object.assign({}, this.data.equipment);
    equipment[key] = event.detail.value;
    this.setData({ equipment: equipment });
    this.scheduleAutoSave();
  },

  onMyopiaToggle: function (event) {
    this.setData({ isMyopic: event.detail.value });
    this.scheduleAutoSave();
  },

  onEquipmentOwnedToggle: function (event) {
    var key = event.currentTarget.dataset.key;
    if (!key) {
      return;
    }
    var owned = Boolean(event.detail.value);
    var equipmentMeta = Object.assign({}, this.data.equipmentMeta);
    equipmentMeta[key] = Object.assign({}, equipmentMeta[key], {
      owned: owned,
      carry: owned ? Boolean(equipmentMeta[key].carry) : false,
      configured: true
    });
    this.setData({
      equipmentMeta: equipmentMeta,
      equipmentSummary: summarizeEquipment(equipmentMeta)
    });
    this.scheduleAutoSave();
  },

  onEquipmentCarryToggle: function (event) {
    var key = event.currentTarget.dataset.key;
    if (!key) {
      return;
    }
    var equipmentMeta = Object.assign({}, this.data.equipmentMeta);
    if (!equipmentMeta[key].owned) {
      equipmentMeta[key] = Object.assign({}, equipmentMeta[key], {
        carry: false,
        configured: true
      });
      this.setData({
        equipmentMeta: equipmentMeta,
        equipmentSummary: summarizeEquipment(equipmentMeta)
      });
      wx.showToast({ title: '无装备不能携带', icon: 'none' });
      return;
    }
    equipmentMeta[key] = Object.assign({}, equipmentMeta[key], {
      carry: Boolean(event.detail.value),
      configured: true
    });
    this.setData({
      equipmentMeta: equipmentMeta,
      equipmentSummary: summarizeEquipment(equipmentMeta)
    });
    this.scheduleAutoSave();
  },

  addCustomField: function () {
    this.setData({
      customFields: this.data.customFields.concat([
        { key: customFieldKey(), label: '', value: '' }
      ])
    });
    this.scheduleAutoSave();
  },

  removeCustomField: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    this.setData({
      customFields: this.data.customFields.filter(function (item, itemIndex) {
        return itemIndex !== index;
      })
    });
    this.scheduleAutoSave();
  },

  onCustomFieldInput: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var field = event.currentTarget.dataset.field;
    var customFields = this.data.customFields.slice();
    if (!customFields[index]) {
      return;
    }
    customFields[index][field] = event.detail.value;
    this.setData({ customFields: customFields });
    this.scheduleAutoSave();
  },

  onLastDiveDateChange: function (event) {
    this.setData({ lastDiveDate: event.detail.value });
    this.scheduleAutoSave();
  },

  openProfileMore: function () {
    var self = this;
    wx.showActionSheet({
      itemList: ['识别潜店表格并填写', '导出潜水员信息'],
      success: function (res) {
        if (res.tapIndex === 0) {
          self.goShopForm();
        } else if (res.tapIndex === 1) {
          self.exportProfile();
        }
      }
    });
  },

  goShopForm: function () {
    var self = this;
    var navigate = function () {
      wx.navigateTo({
        url: '/pages/shop-form/shop-form'
      });
    };

    if (this._autoSaveTimer) {
      clearTimeout(this._autoSaveTimer);
      this._autoSaveTimer = null;
    }
    if (this._dirty || this._saving) {
      this.save({ silent: true, onSuccess: navigate });
      return;
    }
    navigate();
  },

  save: function (options) {
    var self = this;
    var silent = Boolean(options && options.silent);
    var onSuccess = options && options.onSuccess;

    if (this._saving) {
      if (silent) {
        this._pendingSave = true;
      } else {
        // 自动保存进行中用户又点了保存，补一次手动保存，避免按钮点了没反应。
        this._pendingSave = true;
        this._pendingManualSave = true;
      }
      if (onSuccess) {
        this._pendingAfterSave = onSuccess;
      }
      return;
    }

    if (this._autoSaveTimer) {
      clearTimeout(this._autoSaveTimer);
      this._autoSaveTimer = null;
    }

    this._saving = true;
    this.setData({
      // saving 用于内部并发控制；manualSaving 只给底部按钮用，
      // 自动保存不改变按钮，避免按钮文字和禁用状态反复闪烁。
      saving: true,
      manualSaving: !silent,
      autoSaveStatus: 'saving'
    });
    var equipment = {};
    EQUIPMENT_FIELDS.forEach(function (field) {
      equipment[field.key] = String(
        self.data.equipment[field.key] || ''
      ).trim();
    });

    var customFields = this.data.customFields
      .filter(function (field) {
        return field.label.trim() || field.value.trim();
      })
      .map(function (field) {
        return {
          label: field.label.trim(),
          value: field.value.trim()
        };
      });

    var equipmentMeta = {};
    EQUIPMENT_FIELDS.forEach(function (field) {
      var item = self.data.equipmentMeta[field.key] || {};
      equipmentMeta[field.key] = {
        owned: Boolean(item.owned),
        carry: Boolean(item.owned && item.carry),
        configured: Boolean(item.configured)
      };
    });

    var payload = {
      passportName: this.data.passportName.trim(),
      pinyin: this.data.pinyin.trim(),
      heightCm: numberValue(this.data.heightCm),
      weightKg: numberValue(this.data.weightKg),
      isMyopic: this.data.isMyopic,
      myopiaDegree: this.data.isMyopic
        ? this.data.myopiaDegree.trim()
        : '',
      footSize: numberValue(this.data.footSize),
      weightBeltKg: numberValue(this.data.weightBeltKg),
      diverLevel: this.data.diverLevel.trim(),
      certificationNumber: this.data.certificationNumber.trim(),
      diveBottles: numberValue(this.data.diveBottles),
      lastDiveDate: this.data.lastDiveDate,
      lastDiveLocation: this.data.lastDiveLocation.trim(),
      rentalNeeded: hasRentalItems(equipmentMeta),
      rentalEquipment: rentalEquipmentSummary(equipment, equipmentMeta),
      equipment: equipment,
      equipmentMeta: equipmentMeta,
      customFields: customFields
    };

    if (this.data.storageMode === 'local') {
      var savedProfile = localStore.saveProfile(payload);
      if (!savedProfile) {
        this._saving = false;
        this.setData({
          saving: false,
          manualSaving: false,
          autoSaveStatus: 'error'
        });
        if (!silent) {
          wx.showModal({
            title: '保存失败',
            content: '本机存储空间不足，请清理后重试。',
            showCancel: false,
            confirmColor: '#0B3D48'
          });
        }
        return;
      }

      this._profileId = savedProfile._id;
      this._saving = false;
      this._dirty = false;
      this.setData({
        profileId: savedProfile._id,
        saving: false,
        manualSaving: false,
        loadError: '',
        autoSaveStatus: 'saved',
        lastSavedLabel: currentTimeLabel()
      });
      if (!silent) {
        wx.showToast({ title: '档案已保存到本地', icon: 'success' });
      }
      var localCallback = this._pendingAfterSave;
      this._pendingAfterSave = null;
      if (this._pendingSave) {
        this._pendingSave = false;
        this._dirty = true;
        if (localCallback) {
          this._pendingAfterSave = localCallback;
        }
        var localManual = this._pendingManualSave;
        this._pendingManualSave = false;
        this.save({ silent: !localManual });
        return;
      }
      if (localCallback) {
        localCallback();
      }
      return;
    }

    var database = wx.cloud.database();
    payload.updatedAt = database.serverDate();
    var collection = database.collection(config.diverProfilesCollection);
    var action;
    if (this._profileId) {
      action = collection.doc(this._profileId).update({ data: payload });
    } else {
      payload.createdAt = database.serverDate();
      action = collection.add({ data: payload });
    }

    action
      .then(function (res) {
        if (res && res._id) {
          self._profileId = res._id;
          self.setData({ profileId: res._id });
        }

        self._saving = false;
        self.setData({
          saving: false,
          manualSaving: false,
          loadError: '',
          autoSaveStatus: 'saved',
          lastSavedLabel: currentTimeLabel()
        });

        if (!silent) {
          wx.showToast({ title: '档案已保存', icon: 'success' });
        }

        var callback = self._pendingAfterSave;
        self._pendingAfterSave = null;

        if (self._pendingSave) {
          self._pendingSave = false;
          self._dirty = true;
          if (callback) {
            self._pendingAfterSave = callback;
          }
          var pendingManual = self._pendingManualSave;
          self._pendingManualSave = false;
          self.save({ silent: !pendingManual });
        } else {
          self._dirty = false;
          if (callback) {
            callback();
          }
        }
      })
      .catch(function (error) {
        self._saving = false;
        self._pendingAfterSave = null;
        self.setData({
          saving: false,
          manualSaving: false,
          autoSaveStatus: 'error'
        });
        if (!silent) {
          wx.showModal({
            title: '保存失败',
            content:
              (error && (error.errMsg || error.message)) ||
              '请稍后重试',
            showCancel: false,
            confirmColor: '#0B3D48'
          });
        }
      });
  },

  buildExportText: function () {
    var myopia = this.data.isMyopic
      ? '是' + (this.data.myopiaDegree ? '（' + this.data.myopiaDegree + '）' : '')
      : '否';
    var ownedEquipmentNames = equipmentNames(
      this.data.equipment,
      this.data.equipmentMeta
    );
    var rentalNeeded = hasRentalItems(this.data.equipmentMeta);
    var rentalNames = rentalEquipmentSummary(
      this.data.equipment,
      this.data.equipmentMeta
    );

    var lines = [
      '【潜水员信息】',
      '护照姓名：' + emptyValue(this.data.passportName),
      '拼音：' + emptyValue(this.data.pinyin),
      '身高：' + (this.data.heightCm ? this.data.heightCm + ' cm' : '—'),
      '体重：' + (this.data.weightKg ? this.data.weightKg + ' kg' : '—'),
      '近视：' + myopia,
      '脚码：' + (this.data.footSize || '—'),
      '配重重量：' +
        (this.data.weightBeltKg ? this.data.weightBeltKg + ' kg' : '—'),
      '潜水员等级：' + emptyValue(this.data.diverLevel),
      '证书号：' + emptyValue(this.data.certificationNumber),
      '潜水瓶数：' + (this.data.diveBottles || '—'),
      '上次潜水日期：' + emptyValue(this.data.lastDiveDate),
      '上次潜水地点：' + emptyValue(this.data.lastDiveLocation),
      '需要租用装备：' + (rentalNeeded ? 'Yes' : 'No'),
      '租赁装备：' + rentalNames,
      '已有装备：' + (ownedEquipmentNames || '无')
    ];

    var customFields = this.data.customFields.filter(function (field) {
      return field.label || field.value;
    });
    if (customFields.length) {
      lines.push('');
      lines.push('【补充信息】');
      customFields.forEach(function (field) {
        lines.push(
          (field.label || '未命名') + '：' + emptyValue(field.value)
        );
      });
    }

    lines.push('');
    lines.push('导出自：潜水日志小程序');
    return lines.join('\n');
  },

  exportProfile: function () {
    var self = this;
    if (this.data.exporting) {
      return;
    }

    var text = this.buildExportText();
    var hasContent =
      [
        this.data.passportName,
        this.data.pinyin,
        this.data.heightCm,
        this.data.weightKg,
        this.data.myopiaDegree,
        this.data.footSize,
        this.data.weightBeltKg,
        this.data.diverLevel,
        this.data.diveBottles,
        this.data.certificationNumber,
        this.data.lastDiveDate,
        this.data.lastDiveLocation,
        hasRentalItems(this.data.equipmentMeta)
      ].some(Boolean) ||
      Object.keys(this.data.equipment).some(function (key) {
        return self.data.equipment[key];
      }) ||
      this.data.customFields.some(function (field) {
        return field.label || field.value;
      });
    if (!hasContent) {
      wx.showToast({ title: '请先填写潜水档案', icon: 'none' });
      return;
    }

    this.setData({ exporting: true });

    function copyText() {
      wx.setClipboardData({
        data: text,
        success: function () {
          self.setData({ exporting: false });
          wx.showToast({ title: '已复制潜水员信息', icon: 'none' });
        },
        fail: function () {
          self.setData({ exporting: false });
        }
      });
    }

    if (!wx.getFileSystemManager || !wx.shareFileMessage) {
      copyText();
      return;
    }

    var filePath = wx.env.USER_DATA_PATH + '/diver-profile.txt';
    wx.getFileSystemManager().writeFile({
      filePath: filePath,
      data: text,
      encoding: 'utf8',
      success: function () {
        wx.shareFileMessage({
          filePath: filePath,
          fileName: '潜水员信息.txt',
          success: function () {
            self.setData({ exporting: false });
          },
          fail: function () {
            copyText();
          }
        });
      },
      fail: copyText
    });
  }
});
