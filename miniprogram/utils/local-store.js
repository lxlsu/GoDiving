/**
 * 本机数据仓库。
 * 选择「本地」时，日志、证书、档案和计划都不写入云数据库。
 */

var KEYS = {
  logs: 'local_dive_logs',
  certificates: 'local_dive_certificates',
  plans: 'local_dive_plans',
  profile: 'local_diver_profile'
};

function nowIso() {
  return new Date().toISOString();
}

function clone(value) {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

function readList(category) {
  try {
    var value = wx.getStorageSync(KEYS[category]);
    return Array.isArray(value) ? value : [];
  } catch (error) {
    return [];
  }
}

function writeList(category, list) {
  try {
    wx.setStorageSync(KEYS[category], list || []);
    return true;
  } catch (error) {
    return false;
  }
}

function list(category) {
  return clone(readList(category));
}

function createId(category) {
  return (
    'local_' +
    category +
    '_' +
    Date.now().toString(36) +
    '_' +
    Math.random().toString(36).slice(2, 8)
  );
}

function add(category, data) {
  var listValue = readList(category);
  var doc = clone(data) || {};
  doc._id = createId(category);
  doc.storageMode = 'local';
  doc.createdAt = doc.createdAt || nowIso();
  doc.updatedAt = nowIso();
  listValue.unshift(doc);
  if (!writeList(category, listValue)) {
    return null;
  }
  return clone(doc);
}

function update(category, id, data) {
  var listValue = readList(category);
  var found = null;
  for (var i = 0; i < listValue.length; i += 1) {
    if (listValue[i]._id === id) {
      found = Object.assign({}, listValue[i], clone(data), {
        _id: id,
        storageMode: 'local',
        updatedAt: nowIso()
      });
      listValue[i] = found;
      break;
    }
  }
  if (found) {
    if (!writeList(category, listValue)) {
      return null;
    }
  }
  return clone(found);
}

function get(category, id) {
  var listValue = readList(category);
  for (var i = 0; i < listValue.length; i += 1) {
    if (listValue[i]._id === id) {
      return clone(listValue[i]);
    }
  }
  return null;
}

function remove(category, id) {
  var listValue = readList(category);
  var next = listValue.filter(function (item) {
    return item._id !== id;
  });
  writeList(category, next);
  return next.length !== listValue.length;
}

function getProfile() {
  try {
    var value = wx.getStorageSync(KEYS.profile);
    return value && typeof value === 'object' ? clone(value) : null;
  } catch (error) {
    return null;
  }
}

function saveProfile(data) {
  var profile = clone(data) || {};
  profile._id = profile._id || 'local_profile';
  profile.storageMode = 'local';
  profile.updatedAt = nowIso();
  if (!profile.createdAt) {
    profile.createdAt = nowIso();
  }
  try {
    wx.setStorageSync(KEYS.profile, profile);
    return clone(profile);
  } catch (error) {
    return null;
  }
}

module.exports = {
  KEYS: KEYS,
  list: list,
  get: get,
  add: add,
  update: update,
  remove: remove,
  getProfile: getProfile,
  saveProfile: saveProfile,
  nowIso: nowIso
};
