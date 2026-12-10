'use strict';

const config = require('./config');
const { app } = require('./app');
const { pingDatabase, closeDatabase } = require('./db');

const server = app.listen(config.port, '0.0.0.0', function () {
  console.log('');
  console.log('  潜水日志 API 已启动');
  console.log('  地址: http://127.0.0.1:' + config.port);
  console.log('  健康检查: http://127.0.0.1:' + config.port + '/api/health');
  console.log('  开发登录: ' + (config.allowDevLogin ? '已开启' : '已关闭'));
  console.log('');

  pingDatabase()
    .then(function () {
      console.log('[dive-log] MySQL 连接正常');
    })
    .catch(function (error) {
      console.error('[dive-log] MySQL 连接失败: ' + error.message);
      console.error(
        '[dive-log] 请确认已执行 server/sql/schema.sql，并检查 server/.env 的数据库配置'
      );
    });
});

server.on('error', function (error) {
  console.error('[dive-log] 服务启动失败:', error.message);
  process.exit(1);
});

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  console.log('\n[dive-log] 收到 ' + signal + '，正在关闭服务…');
  server.close(function () {
    closeDatabase()
      .catch(function () {
        return null;
      })
      .then(function () {
        process.exit(0);
      });
  });

  setTimeout(function () {
    process.exit(1);
  }, 8000).unref();
}

process.on('SIGINT', function () {
  shutdown('SIGINT');
});

process.on('SIGTERM', function () {
  shutdown('SIGTERM');
});
