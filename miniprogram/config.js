/**
 * 潜水日志 · CloudBase 配置
 *
 * 小程序直接使用微信云开发数据库和云存储，不再依赖 MySQL 或自建后端。
 */
module.exports = {
  cloudEnv: 'cloud1-d6g4d7apoc8f9db91',
  logsCollection: 'dive_logs',
  certificatesCollection: 'dive_certificates',
  diverProfilesCollection: 'diver_profiles',
  plansCollection: 'dive_plans',
  feedbackCollection: 'user_feedback',
  // 旧版单张证书集合，仅在证书页做一次性迁移时读取
  legacyProfilesCollection: 'dive_profiles',

  // 小程序端单次查询最多 20 条，首页会自动拉取全部自己的记录用于累计统计。
  pageSize: 20,

  // 防止异常数据导致无限分页；个人日志一般远小于这个数量。
  maxLogs: 2000
};
