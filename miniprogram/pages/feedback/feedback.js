var config = require('../../config');

function extensionOf(path) {
  var match = /\.([a-zA-Z0-9]+)(?:\?|$)/.exec(String(path || ''));
  return match ? match[1].toLowerCase() : 'jpg';
}

function isMissingCollectionError(error) {
  var message = String(
    (error && (error.errMsg || error.message)) || ''
  );
  var code = String(
    (error && (error.errCode || error.code)) || ''
  );
  return (
    code === '-502005' ||
    code === 'DATABASE_COLLECTION_NOT_EXIST' ||
    message.indexOf('collection not exists') > -1 ||
    message.indexOf('Db or Table not exist') > -1 ||
    message.indexOf('DATABASE_COLLECTION_NOT_EXIST') > -1 ||
    message.indexOf('ResourceNotFound') > -1
  );
}

function feedbackErrorMessage(error) {
  var message = String(
    (error && (error.errMsg || error.message)) || ''
  );
  if (isMissingCollectionError(error)) {
    return (
      '云数据库里还没有「' +
      config.feedbackCollection +
      '」集合。\n\n请打开云开发控制台 → 数据库，新建名为 ' +
      config.feedbackCollection +
      ' 的集合，权限设为「仅创建者可读写 / PRIVATE」，然后重新提交。\n\n当前填写的内容会保留，不需要重新输入。'
    );
  }
  if (
    message.indexOf('permission') > -1 ||
    message.indexOf('PERMISSION') > -1 ||
    message.indexOf('-502003') > -1
  ) {
    return (
      '没有写入「' +
      config.feedbackCollection +
      '」集合的权限。请检查云开发控制台里该集合是否已创建，并把权限设为「仅创建者可读写 / PRIVATE」。'
    );
  }
  return message || '请稍后重试，并确认已创建 user_feedback 集合。';
}

Page({
  data: {
    content: '',
    contact: '',
    images: [],
    maxImages: 3,
    submitting: false,
    uploadStatus: ''
  },

  onContentInput: function (event) {
    this.setData({ content: event.detail.value });
  },

  onContactInput: function (event) {
    this.setData({ contact: event.detail.value });
  },

  addImages: function (paths) {
    var images = this.data.images.slice();
    (paths || []).forEach(function (path) {
      if (path && images.indexOf(path) === -1) {
        images.push(path);
      }
    });
    this.setData({
      images: images.slice(0, this.data.maxImages)
    });
  },

  chooseImages: function () {
    var self = this;
    var remain = this.data.maxImages - this.data.images.length;
    if (remain <= 0) {
      return;
    }

    if (wx.chooseMedia) {
      wx.chooseMedia({
        count: remain,
        mediaType: ['image'],
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
        success: function (res) {
          self.addImages(
            (res.tempFiles || []).map(function (file) {
              return file.tempFilePath;
            })
          );
        }
      });
      return;
    }

    wx.chooseImage({
      count: remain,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: function (res) {
        self.addImages(res.tempFilePaths || []);
      }
    });
  },

  removeImage: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var images = this.data.images.filter(function (item, itemIndex) {
      return itemIndex !== index;
    });
    this.setData({ images: images });
  },

  previewImage: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    wx.previewImage({
      current: this.data.images[index],
      urls: this.data.images
    });
  },

  submit: function () {
    var self = this;
    if (this.data.submitting) {
      return;
    }

    var content = String(this.data.content || '').trim();
    if (!content && !this.data.images.length) {
      wx.showToast({
        title: '写点内容或添加图片',
        icon: 'none'
      });
      return;
    }

    this.setData({
      submitting: true,
      uploadStatus: this.data.images.length ? '正在上传图片…' : '正在提交…'
    });

    var uploaded = [];
    var images = this.data.images.slice();

    function cleanupUploaded() {
      if (!uploaded.length) {
        return;
      }
      wx.cloud.deleteFile({ fileList: uploaded }).catch(function () {});
    }

    function fail(error) {
      cleanupUploaded();
      self.setData({
        submitting: false,
        uploadStatus: ''
      });
      wx.showModal({
        title: '提交失败',
        content: feedbackErrorMessage(error),
        showCancel: false,
        confirmText: '知道了',
        confirmColor: '#0B3D48'
      });
    }

    function saveFeedback() {
      wx.cloud
        .database()
        .collection(config.feedbackCollection)
        .add({
          data: {
            content: content,
            images: uploaded,
            contact: String(self.data.contact || '').trim(),
            status: 'new',
            createdAt: wx.cloud.database().serverDate()
          }
        })
        .then(function () {
          self.setData({
            submitting: false,
            uploadStatus: '',
            content: '',
            contact: '',
            images: []
          });
          wx.showToast({
            title: '感谢反馈',
            icon: 'success'
          });
          setTimeout(function () {
            wx.navigateBack({
              fail: function () {
                wx.reLaunch({ url: '/pages/index/index' });
              }
            });
          }, 700);
        })
        .catch(fail);
    }

    function uploadAt(index) {
      if (index >= images.length) {
        saveFeedback();
        return;
      }

      var path = images[index];
      var cloudPath =
        'feedback/' +
        Date.now() +
        '-' +
        Math.random().toString(36).slice(2, 8) +
        '.' +
        extensionOf(path);

      wx.cloud
        .uploadFile({
          cloudPath: cloudPath,
          filePath: path
        })
        .then(function (res) {
          uploaded.push(res.fileID);
          self.setData({
            uploadStatus:
              '正在上传图片 ' + (index + 1) + ' / ' + images.length + '…'
          });
          uploadAt(index + 1);
        })
        .catch(fail);
    }

    uploadAt(0);
  }
});
