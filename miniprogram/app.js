var config = require('./config');

App({
  onLaunch: function () {
    if (!wx.cloud) {
      console.error('当前基础库不支持云开发，请升级微信或基础库');
      return;
    }

    try {
      wx.cloud.init({
        env: config.cloudEnv,
        traceUser: true
      });
    } catch (error) {
      console.error('云开发初始化失败', error);
    }
  },

  globalData: {
    appName: '潜水日志',
    logsDirty: false,
    lastDiveType: '',
    logIdMap: {},
    latestLogs: {}
  }
});
