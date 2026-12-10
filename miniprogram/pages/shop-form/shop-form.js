var config = require('../../config');

var EQUIPMENT_LABELS = {
  mask: '面镜',
  snorkel: '呼吸管',
  fins: '脚蹼',
  suit: '湿衣/干衣',
  bcd: 'BCD',
  regulator: '调节器',
  computer: '电脑表',
  boots: '潜水靴',
  other: '其他装备'
};

function isRentalItem(meta, key) {
  var item = meta && meta[key];
  return Boolean(item && item.configured && !item.owned);
}

function equipmentNames(equipment, meta) {
  var names = [];
  Object.keys(EQUIPMENT_LABELS).forEach(function (key) {
    var item = meta && meta[key];
    var value = equipment && equipment[key];
    if (!item || !item.owned || !value) {
      return;
    }
    if (key === 'other') {
      names.push('其他装备（' + value + '）');
    } else {
      names.push(EQUIPMENT_LABELS[key]);
    }
  });
  return names.join('、');
}

function rentalEquipmentNames(equipment, meta) {
  var parts = [];
  Object.keys(EQUIPMENT_LABELS).forEach(function (key) {
    if (!isRentalItem(meta, key)) {
      return;
    }
    var value = equipment && equipment[key];
    parts.push(
      value ? EQUIPMENT_LABELS[key] + ' ' + value : EQUIPMENT_LABELS[key]
    );
  });
  return parts.join('、');
}

function rentalItemValue(equipment, meta, key) {
  if (!isRentalItem(meta, key)) {
    return 'No';
  }
  return (equipment && equipment[key]) || 'Yes';
}

function normalizeLabel(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^\u4e00-\u9fa5a-z0-9]/g, '');
}

function joinParts(parts) {
  return parts.filter(Boolean).join(' · ');
}

function uniqueJoin(parts) {
  var seen = {};
  var result = [];
  parts.forEach(function (part) {
    if (part && !seen[part]) {
      seen[part] = true;
      result.push(part);
    }
  });
  return result.join(' · ');
}

function myopiaText(profile) {
  if (!profile.isMyopic) {
    return '否';
  }
  return profile.myopiaDegree
    ? '是（' + profile.myopiaDegree + '）'
    : '是';
}

function buildDefinitions(profile) {
  var equipment = profile.equipment || {};
  var equipmentMeta = profile.equipmentMeta || {};
  var hasRental = Object.keys(EQUIPMENT_LABELS).some(function (key) {
    return isRentalItem(equipmentMeta, key);
  });
  var hotelRoom = joinParts([profile.hotel, profile.roomNumber]);
  var namePinyin = uniqueJoin([profile.passportName, profile.pinyin]);

  var definitions = [
    {
      key: 'passportNamePinyin',
      label: '护照姓名/拼音',
      aliases: [
        '护照姓名/拼音',
        '护照姓名拼音',
        '姓名拼音',
        '名字拼音',
        '姓名拼音同潜水证',
        '姓名拼音同潜水证name',
        'name pinyin'
      ],
      value: namePinyin
    },
    {
      key: 'passportName',
      label: '护照姓名',
      aliases: ['护照姓名', '护照名', '姓名', 'passport name', 'passport', 'full name', 'name'],
      value: profile.passportName || ''
    },
    {
      key: 'pinyin',
      label: '拼音',
      aliases: [
        '拼音姓名',
        '拼音字母',
        '名字',
        '英文名',
        '拼音',
        'pinyin',
        'name in pinyin',
        'english name'
      ],
      value: profile.pinyin || ''
    },
    {
      key: 'hotelRoom',
      label: '酒店-房间号',
      aliases: ['酒店-房间号', '酒店房间号', '酒店及房间号', '住宿房间', 'hotel room', 'hotel & room'],
      value: hotelRoom
    },
    {
      key: 'hotel',
      label: '酒店',
      aliases: ['酒店名称', '酒店', 'hotel'],
      value: profile.hotel || ''
    },
    {
      key: 'roomNumber',
      label: '房间号',
      aliases: ['房间号', '房号', 'room number', 'room no', 'room'],
      value: profile.roomNumber || ''
    },
    {
      key: 'heightCm',
      label: '身高',
      aliases: ['身高', 'height'],
      value: profile.heightCm ? profile.heightCm + ' cm' : ''
    },
    {
      key: 'weightKg',
      label: '体重',
      aliases: ['体重', 'weight'],
      value: profile.weightKg ? profile.weightKg + ' kg' : ''
    },
    {
      key: 'myopia',
      label: '近视/度数',
      aliases: ['近视度数', '是否近视', '近视', '视力', 'myopia', 'prescription', 'vision'],
      value: myopiaText(profile)
    },
    {
      key: 'footSize',
      label: '脚尺码',
      aliases: ['脚尺码', '脚码', '鞋码shoes', '鞋码', '脚长', 'foot size', 'shoe size', 'shoes', 'fin size'],
      value: profile.footSize ? String(profile.footSize) : ''
    },
    {
      key: 'weightBeltKg',
      label: '配重重量',
      aliases: ['配重重量', '配重带', '配重weight', '配重', 'weight belt', 'weights', 'weight'],
      value: profile.weightBeltKg
        ? profile.weightBeltKg + ' kg'
        : ''
    },
    {
      key: 'diverLevel',
      label: '潜水员等级',
      aliases: [
        '最高潜水证书等级',
        '最高证书等级',
        '潜水员等级',
        '潜水等级',
        '证书等级',
        '级别level',
        '级别',
        'diver level',
        'certification level',
        'level'
      ],
      value: profile.diverLevel || ''
    },
    {
      key: 'certificationNumber',
      label: '证书号',
      aliases: ['证书编号', '证书号', 'certification number', 'cert number', 'cert no'],
      value: profile.certificationNumber || ''
    },
    {
      key: 'diveBottles',
      label: '潜水瓶数',
      aliases: [
        '总潜水瓶数',
        '潜水瓶数经验',
        '瓶数经验',
        '潜水瓶数',
        '瓶数',
        '潜水次数',
        'dive log',
        'dive count',
        'number of dives',
        'total dives',
        'logged dives'
      ],
      value: profile.diveBottles ? String(profile.diveBottles) : ''
    },
    {
      key: 'lastDiveDate',
      label: '上次潜水日期',
      aliases: [
        '上一次潜水时间',
        '上一次潜水日期',
        '上次潜水时间',
        '上次潜水日期',
        '最近一次潜水日期',
        '最后潜水日期',
        'last time dive',
        'last dive date'
      ],
      value: profile.lastDiveDate || ''
    },
    {
      key: 'lastDiveLocation',
      label: '上次潜水地点',
      aliases: ['上次潜水地点', '最近一次潜水地点', '最后潜水地点', 'last dive location'],
      value: profile.lastDiveLocation || ''
    },
    {
      key: 'flightInfo',
      label: '航班信息',
      aliases: ['航班信息', '航班', 'flight information', 'flight info', 'flight'],
      value: profile.flightInfo || ''
    },
    {
      key: 'itinerary',
      label: '行程项目',
      aliases: ['行程项目', '行程安排', '行程', 'itinerary', 'trip schedule'],
      value: profile.itinerary || ''
    },
    {
      key: 'rentalNeeded',
      label: '需要租用装备',
      aliases: [
        '需不需要租用装备',
        '是否需要租用装备',
        '是否需要租赁装备',
        '需要租用装备',
        '是否需要租装备',
        'need rental',
        'need to rent'
      ],
      value: hasRental ? 'Yes' : 'No'
    },
    {
      key: 'rentalBcd',
      label: 'BCD 租用',
      aliases: ['bcd租用', '租用bcd', 'bcd尺码', 'bcd size', 'bcd'],
      value: rentalItemValue(equipment, equipmentMeta, 'bcd')
    },
    {
      key: 'rentalRegulator',
      label: '调节器租用',
      aliases: ['调节器租用', '租用调节器', '调节器', 'regulator'],
      value: rentalItemValue(equipment, equipmentMeta, 'regulator')
    },
    {
      key: 'rentalBoots',
      label: '潜水靴租用',
      aliases: ['潜水靴租用', '租用潜水靴', '潜水靴', 'boots', 'booties'],
      value: rentalItemValue(equipment, equipmentMeta, 'boots')
    },
    {
      key: 'rentalFins',
      label: '脚蹼租用',
      aliases: ['脚蹼租用', '租用脚蹼', '脚蹼', 'fins'],
      value: rentalItemValue(equipment, equipmentMeta, 'fins')
    },
    {
      key: 'rentalMask',
      label: '面镜租用',
      aliases: ['面镜租用', '租用面镜', '面镜', 'mask'],
      value: rentalItemValue(equipment, equipmentMeta, 'mask')
    },
    {
      key: 'rentalSuit',
      label: '潜水衣租用',
      aliases: ['潜水衣租用', '租用潜水衣', '潜水衣', 'wetsuit', 'dive suit'],
      value: rentalItemValue(equipment, equipmentMeta, 'suit')
    },
    {
      key: 'rentalEquipment',
      label: '需要租赁的装备',
      aliases: [
        '需要租赁哪些装备',
        '需要租赁的装备',
        '需要租赁装备',
        '租赁哪些装备',
        '租赁装备',
        '租用装备',
        '装备租赁',
        '是否需要租赁',
        'rental equipment',
        'equipment rental',
        'rent gear',
        'gear rental',
        'rental gear'
      ],
      value: rentalEquipmentNames(equipment, equipmentMeta) || 'No'
    },
    {
      key: 'equipment',
      label: '已有装备',
      aliases: ['已有装备', '个人装备', '自带装备own', '自带装备', '装备信息', '潜水装备', '装备', 'owned equipment', 'equipment', 'gear'],
      value: equipmentNames(equipment, equipmentMeta) || '无'
    }
  ];

  (profile.customFields || []).forEach(function (field, index) {
    if (!field.label) {
      return;
    }
    definitions.push({
      key: 'custom-' + index,
      label: field.label,
      aliases: [field.label],
      value: field.value || ''
    });
  });

  return definitions;
}

function matchDefinition(lineLabel, definitions, rentalDetails) {
  var normalized = normalizeLabel(lineLabel);
  if (!normalized) {
    return null;
  }

  var best = null;
  var bestScore = -1;
  var rentalContext = /租|rent|hire/.test(normalized);

  function findByKey(key) {
    return definitions.filter(function (definition) {
      return definition.key === key;
    })[0];
  }

  // “需不需要租用装备”是 Yes/No，不是具体装备清单。
  if (
    /需不需要|是否需要|need rental|need to rent/.test(normalized) &&
    rentalContext
  ) {
    var neededDefinition = findByKey('rentalNeeded');
    if (neededDefinition) {
      return neededDefinition;
    }
  }

  // “需要租赁哪些潜水装备”这类中间多了修饰词的行，直接按租赁语境处理。
  if (rentalContext && /装备|equipment|gear/.test(normalized)) {
    var rentalDefinition = findByKey('rentalEquipment');
    if (rentalDefinition) {
      return rentalDefinition;
    }
  }

  definitions.forEach(function (definition) {
    if (
      definition.key.indexOf('rental') === 0 &&
      !rentalDetails &&
      !rentalContext &&
      definition.key !== 'rentalNeeded' &&
      definition.key !== 'rentalEquipment'
    ) {
      return;
    }

    (definition.aliases || []).forEach(function (alias) {
      var normalizedAlias = normalizeLabel(alias);
      if (!normalizedAlias) {
        return;
      }
      if (normalized.indexOf(normalizedAlias) === -1) {
        return;
      }
      var score = normalizedAlias.length;
      if (normalized === normalizedAlias) {
        score += 60;
      }
      if (definition.key.indexOf('custom-') === 0) {
        score += 30;
      }
      if (rentalContext) {
        if (definition.key === 'rentalEquipment') {
          score += 100;
        } else if (definition.key === 'equipment') {
          score -= 100;
        }
      }
      if (rentalDetails) {
        if (definition.key.indexOf('rental') === 0) {
          score += 250;
        } else if (definition.key === 'equipment') {
          score -= 150;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        best = definition;
      }
    });
  });

  return best;
}

function splitFormLines(text) {
  return String(text || '')
    .split(/\r?\n|；|;/)
    .map(function (line) {
      return line.replace(/^[\s*•·\-—]+/, '').trim();
    })
    .filter(Boolean);
}

function parseRequirements(text, definitions) {
  var requirements = [];
  var unmatched = [];
  var seen = {};
  var unmatchedSeen = {};
  var rentalDetails = false;

  splitFormLines(text).forEach(function (line) {
    var normalizedLine = normalizeLabel(line);

    if (/如需要请填写以下详细|租赁装备明细|租用装备明细/.test(normalizedLine)) {
      rentalDetails = true;
      return;
    }
    if (/如有不清楚|不清楚尺寸|备注身高体重/.test(normalizedLine)) {
      rentalDetails = false;
      return;
    }

    var colonIndex = line.search(/[:：]/);
    var labelPart = colonIndex > -1 ? line.slice(0, colonIndex) : line;
    labelPart = labelPart.trim();
    if (!labelPart || labelPart.length > 60) {
      return;
    }

    var definition = matchDefinition(labelPart, definitions, rentalDetails);
    if (definition) {
      if (!seen[definition.key]) {
        seen[definition.key] = true;
        requirements.push({
          key: definition.key,
          label: definition.label,
          value: definition.value || '',
          missing: !definition.value
        });
      }
      return;
    }

    if (colonIndex > -1 && labelPart.length >= 2) {
      var clean = labelPart.replace(/[（(].*?[）)]/g, '').trim();
      var key = normalizeLabel(clean);
      if (key && key.length <= 30 && !unmatchedSeen[key]) {
        unmatchedSeen[key] = true;
        unmatched.push(clean);
      }
    }
  });

  if (!requirements.length) {
    requirements = definitions
      .filter(function (definition) {
        return definition.key.indexOf('custom-') !== 0;
      })
      .map(function (definition) {
        return {
          key: definition.key,
          label: definition.label,
          value: definition.value || '',
          missing: !definition.value
        };
      });
  }

  return {
    requirements: requirements,
    unmatched: unmatched
  };
}

function fillOriginalText(text, definitions) {
  var rentalDetails = false;
  var inputLines = String(text || '').split(/\r?\n/);

  return inputLines
    .map(function (rawLine) {
      var body = rawLine.trim();
      if (!body) {
        return rawLine;
      }

      var normalizedLine = normalizeLabel(body);
      if (/如需要请填写以下详细|租赁装备明细|租用装备明细/.test(normalizedLine)) {
        rentalDetails = true;
        return rawLine;
      }
      if (/如有不清楚|不清楚尺寸|备注身高体重/.test(normalizedLine)) {
        rentalDetails = false;
        return rawLine;
      }

      var colonIndex = body.search(/[:：]/);
      var labelPart =
        colonIndex > -1 ? body.slice(0, colonIndex).trim() : body;
      if (!labelPart || labelPart.length > 60) {
        return rawLine;
      }

      var definition = matchDefinition(labelPart, definitions, rentalDetails);
      if (!definition) {
        return rawLine;
      }

      var value = definition.value || '未填写';
      var leading = rawLine.match(/^\s*/)[0];

      if (colonIndex > -1) {
        var colon = body.charAt(colonIndex);
        return (
          leading +
          body.slice(0, colonIndex).replace(/\s+$/, '') +
          colon +
          ' ' +
          value
        );
      }
      return leading + body + '：' + value;
    })
    .join('\n');
}

Page({
  data: {
    loading: true,
    profileMissing: false,
    formText: '',
    requirements: [],
    unmatched: [],
    resultText: '',
    parsing: false,
    copying: false,
    exporting: false,
    hasResult: false,
    missingCount: 0
  },

  onShow: function () {
    this.loadProfile();
  },

  loadProfile: function () {
    var self = this;
    wx.cloud
      .database()
      .collection(config.diverProfilesCollection)
      .limit(1)
      .get()
      .then(function (res) {
        var profile = res.data && res.data[0];
        if (!profile) {
          self.setData({
            loading: false,
            profileMissing: true
          });
          return;
        }
        self._profile = profile;
        self.setData({
          loading: false,
          profileMissing: false
        });
        if (self.data.hasResult && self.data.formText) {
          self.parseForm();
        }
      })
      .catch(function (error) {
        self.setData({
          loading: false,
          profileMissing: true
        });
        wx.showModal({
          title: '读取潜水档案失败',
          content:
            (error && (error.errMsg || error.message)) ||
            '请先在档案页填写潜水员信息。',
          showCancel: false,
          confirmColor: '#0B3D48'
        });
      });
  },

  onFormInput: function (event) {
    this.setData({
      formText: event.detail.value,
      hasResult: false
    });
  },

  readClipboard: function () {
    var self = this;
    wx.getClipboardData({
      success: function (res) {
        if (!res.data) {
          wx.showToast({ title: '剪贴板没有文字', icon: 'none' });
          return;
        }
        self.setData({
          formText: res.data,
          hasResult: false,
          requirements: [],
          unmatched: [],
          resultText: '',
          missingCount: 0
        });
        wx.showToast({ title: '已粘贴剪贴板', icon: 'none' });
      },
      fail: function () {
        wx.showToast({ title: '读取剪贴板失败', icon: 'none' });
      }
    });
  },

  clearForm: function () {
    this.setData({
      formText: '',
      requirements: [],
      unmatched: [],
      resultText: '',
      hasResult: false,
      missingCount: 0
    });
  },

  parseForm: function () {
    if (!this._profile) {
      wx.showToast({ title: '请先维护潜水档案', icon: 'none' });
      return;
    }
    if (!this.data.formText.trim()) {
      wx.showToast({ title: '请先粘贴潜店表格文字', icon: 'none' });
      return;
    }

    this.setData({ parsing: true });
    var definitions = buildDefinitions(this._profile);
    var parsed = parseRequirements(this.data.formText, definitions);
    this.setData({
      parsing: false,
      requirements: parsed.requirements,
      unmatched: parsed.unmatched,
      resultText: fillOriginalText(this.data.formText, definitions),
      hasResult: true,
      missingCount: parsed.requirements.filter(function (item) {
        return item.missing;
      }).length
    });
  },

  copyResult: function () {
    if (!this.data.resultText) {
      return;
    }
    var self = this;
    wx.setClipboardData({
      data: this.data.resultText,
      success: function () {
        self.setData({ copying: false });
        wx.showToast({ title: '已复制填写结果', icon: 'none' });
      }
    });
  },

  exportResult: function () {
    var self = this;
    if (!this.data.resultText || this.data.exporting) {
      return;
    }

    this.setData({ exporting: true });
    var text = this.data.resultText;

    function copyText() {
      wx.setClipboardData({
        data: text,
        success: function () {
          self.setData({ exporting: false });
          wx.showToast({ title: '已复制填写结果', icon: 'none' });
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

    var filePath = wx.env.USER_DATA_PATH + '/shop-form.txt';
    wx.getFileSystemManager().writeFile({
      filePath: filePath,
      data: text,
      encoding: 'utf8',
      success: function () {
        wx.shareFileMessage({
          filePath: filePath,
          fileName: '潜店信息.txt',
          success: function () {
            self.setData({ exporting: false });
          },
          fail: copyText
        });
      },
      fail: copyText
    });
  },

  goProfile: function () {
    wx.navigateTo({
      url: '/pages/profile/profile'
    });
  }
});
