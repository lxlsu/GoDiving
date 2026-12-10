/**
 * 文本文件导出：优先转发文件，失败时复制到剪贴板。
 */

function copyText(text, done) {
  wx.setClipboardData({
    data: text,
    success: function () {
      if (done) {
        done();
      }
    },
    fail: function () {
      if (done) {
        done();
      }
    }
  });
}

function shareTextFile(text, fileName, done) {
  if (!wx.getFileSystemManager || !wx.shareFileMessage) {
    copyText(text, done);
    return;
  }

  var filePath =
    (wx.env.USER_DATA_PATH || '') + '/' + String(fileName || 'export.txt');

  wx.getFileSystemManager().writeFile({
    filePath: filePath,
    data: text,
    encoding: 'utf8',
    success: function () {
      wx.shareFileMessage({
        filePath: filePath,
        fileName: fileName,
        success: function () {
          if (done) {
            done();
          }
        },
        fail: function () {
          copyText(text, done);
        }
      });
    },
    fail: function () {
      copyText(text, done);
    }
  });
}

module.exports = {
  shareTextFile: shareTextFile
};
