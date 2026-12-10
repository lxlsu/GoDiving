/**
 * 每个保存页面分别记住自己的保存方式。
 * 注意：意见反馈始终使用云存储，不读取这里的设置。
 */

var KEY = 'storage_mode_by_category';

var DEFAULTS = {
  logs: 'cloud',
  certificates: 'cloud',
  profile: 'cloud',
  plans: 'cloud'
};

function all() {
  try {
    var value = wx.getStorageSync(KEY);
    return value && typeof value === 'object' ? value : {};
  } catch (error) {
    return {};
  }
}

function get(category) {
  var saved = all()[category];
  return saved === 'local' ? 'local' : DEFAULTS[category] || 'cloud';
}

function set(category, mode) {
  var value = all();
  value[category] = mode === 'local' ? 'local' : 'cloud';
  try {
    wx.setStorageSync(KEY, value);
  } catch (error) {}
}

function label(mode) {
  return mode === 'local' ? '本地保存' : '云存储';
}

module.exports = {
  get: get,
  set: set,
  label: label
};
