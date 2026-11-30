App({
  onLaunch() {
    // 初始化云托管能力
    wx.cloud.init({
      env: "cloud1-d6g4d7apoc8f9db91", // 请务必替换为你云托管控制台的环境ID
      traceUser: true,
    });

    // 登录（原代码保留）
    wx.login({
      success: res => {
        // 发送 res.code 到后台换取 openId, sessionKey, unionId
      }
    })
  },
  globalData: {
    userInfo: null
  }
})