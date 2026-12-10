var config = require('../../config');
var format = require('../../utils/format');
var localStore = require('../../utils/local-store');
var storageMode = require('../../utils/storage-mode');

var MAX_BYTES = 8 * 1024 * 1024;
var MAX_COUNT = 20;
var MIME_BY_EXT = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp'
};

function cloudErrorMessage(error, fallback) {
  var raw =
    (error && (error.errMsg || error.message)) ||
    fallback ||
    '操作失败，请稍后重试';

  if (raw.indexOf('collection not exists') > -1) {
    return (
      '云数据库集合不存在，请先创建 ' +
      config.certificatesCollection +
      ' 集合'
    );
  }
  if (
    raw.indexOf('permission') > -1 ||
    raw.indexOf('PERMISSION') > -1 ||
    raw.indexOf('-502003') > -1
  ) {
    return '没有云数据库权限，请把集合权限设为“读取和修改本人数据[PRIVATE]”';
  }
  return raw;
}

function extensionInfo(path) {
  var match = String(path || '').match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
  var extension = match ? match[1].toLowerCase() : 'jpg';
  if (!MIME_BY_EXT[extension]) {
    extension = 'jpg';
  }
  return {
    extension: extension,
    mimeType: MIME_BY_EXT[extension]
  };
}

function formatFileSize(bytes) {
  var size = Number(bytes) || 0;
  if (!size) {
    return '';
  }
  if (size < 1024 * 1024) {
    return Math.max(1, Math.round(size / 1024)) + ' KB';
  }
  return (size / 1024 / 1024).toFixed(1) + ' MB';
}

Page({
  data: {
    loading: true,
    loadError: '',
    certificates: [],
    uploading: false,
    uploadProgress: '',
    downloading: false,
    removingId: '',
    storageMode: 'cloud'
  },

  onLoad: function () {
    this.setData({
      storageMode: storageMode.get('certificates')
    });
  },

  onStorageModeChange: function (event) {
    var mode =
      event.currentTarget.dataset.mode === 'local' ? 'local' : 'cloud';
    this.setData({ storageMode: mode });
    storageMode.set('certificates', mode);
  },

  onShow: function () {
    this.loadCertificates();
  },

  onPullDownRefresh: function () {
    this.loadCertificates(true);
  },

  loadCertificates: function (fromPullDown) {
    var self = this;
    this.setData({
      loading: !this.data.certificates.length,
      loadError: ''
    });

    var migration =
      this.data.storageMode === 'cloud'
        ? this.migrateLegacyProfiles()
        : Promise.resolve(0);

    migration
      .then(function (migrated) {
        if (migrated > 0) {
          wx.showToast({
            title: '已迁移 ' + migrated + ' 张旧证书',
            icon: 'none'
          });
        }
        return self.fetchCertificates();
      })
      .then(function (certificates) {
        self.setData({
          loading: false,
          certificates: certificates
        });
        return self.downloadThumbnails(certificates);
      })
      .catch(function (error) {
        self.setData({
          loading: false,
          loadError: cloudErrorMessage(error, '读取潜水证失败')
        });
      })
      .then(function () {
        if (fromPullDown) {
          wx.stopPullDownRefresh();
        }
      });
  },

  fetchCertificates: function () {
    var self = this;
    return wx.cloud
      .database()
      .collection(config.certificatesCollection)
      .orderBy('createdAt', 'desc')
      .limit(MAX_COUNT)
      .get()
      .catch(function () {
        return { data: [] };
      })
      .then(function (res) {
        var certificates = (res.data || []).map(function (doc) {
          return self.normalizeCertificate(doc);
        });
        var localCertificates = localStore
          .list('certificates')
          .map(function (doc) {
            return self.normalizeCertificate(doc);
          });
        return certificates
          .concat(localCertificates)
          .sort(function (a, b) {
            return String(b.createdAt || '') < String(a.createdAt || '')
              ? -1
              : 1;
          })
          .slice(0, MAX_COUNT);
      });
  },

  /**
   * 旧版只有一张证书，存于 dive_profiles.certificateFileId。
   * 这里一次性复制为 dive_certificates 文档，不移动云存储文件本身。
   * 迁移成功后清空旧字段；重复执行也不会产生重复文档。
   */
  migrateLegacyProfiles: function () {
    var self = this;
    var database = wx.cloud.database();

    return database
      .collection(config.legacyProfilesCollection)
      .limit(20)
      .get()
      .then(function (res) {
        var profiles = (res.data || []).filter(function (profile) {
          return profile.certificateFileId;
        });
        var chain = Promise.resolve(0);

        profiles.forEach(function (profile) {
          chain = chain.then(function (count) {
            return self
              .migrateLegacyProfile(profile)
              .then(function (migrated) {
                return count + (migrated ? 1 : 0);
              })
              .catch(function () {
                return count;
              });
          });
        });

        return chain;
      })
      .catch(function () {
        // 没有旧集合或旧集合无权限时忽略，不阻塞新证书页。
        return 0;
      });
  },

  migrateLegacyProfile: function (profile) {
    var self = this;
    var database = wx.cloud.database();
    var fileId = profile.certificateFileId;

    return database
      .collection(config.certificatesCollection)
      .where({ fileId: fileId })
      .limit(1)
      .get()
      .then(function (existing) {
        if (existing.data && existing.data.length) {
          return self.clearLegacyProfile(profile).then(function () {
            return false;
          });
        }

        var data = {
          fileId: fileId,
          mimeType: 'image/jpeg',
          fileSize: 0,
          originalName: 'legacy-certificate',
          createdAt:
            profile.certificateUpdatedAt ||
            profile.updatedAt ||
            database.serverDate(),
          migratedFromProfile: true
        };

        return database
          .collection(config.certificatesCollection)
          .add({ data: data })
          .then(function () {
            return self.clearLegacyProfile(profile).then(function () {
              return true;
            });
          });
      });
  },

  clearLegacyProfile: function (profile) {
    var database = wx.cloud.database();
    return database
      .collection(config.legacyProfilesCollection)
      .doc(profile._id)
      .update({
        data: {
          certificateFileId: '',
          certificateUpdatedAt: database.serverDate()
        }
      })
      .then(function () {
        return true;
      })
      .catch(function () {
        // 清空失败不影响已迁移的证书；下一次会通过 fileId 去重。
        return false;
      });
  },

  normalizeCertificate: function (doc) {
    return {
      _id: doc._id,
      fileId: doc.fileId,
      mimeType: doc.mimeType || '',
      fileSize: Number(doc.fileSize) || 0,
      originalName: doc.originalName || '',
      createdAt: doc.createdAt,
      dateLabel: format.formatTimestamp(doc.createdAt) || '刚上传',
      sizeLabel: formatFileSize(doc.fileSize),
      localPath: doc.localPath || '',
      storageMode: doc.storageMode === 'local' ? 'local' : 'cloud',
      imageError: false
    };
  },

  downloadThumbnails: function (certificates) {
    var self = this;
    return Promise.all(
      certificates.map(function (certificate) {
        return self.downloadThumbnail(certificate);
      })
    );
  },

  downloadThumbnail: function (certificate) {
    var self = this;

    if (certificate.localPath) {
      return Promise.resolve();
    }

    if (!wx.cloud || !wx.cloud.downloadFile) {
      certificate.imageError = true;
      this.updateCertificate(certificate);
      return Promise.resolve();
    }

    return new Promise(function (resolve) {
      wx.cloud.downloadFile({
        fileID: certificate.fileId,
        success: function (res) {
          certificate.localPath = res.tempFilePath;
          certificate.imageError = false;
          self.updateCertificate(certificate);
          resolve();
        },
        fail: function () {
          certificate.imageError = true;
          self.updateCertificate(certificate);
          resolve();
        }
      });
    });
  },

  updateCertificate: function (certificate) {
    var certificates = this.data.certificates.map(function (item) {
      return item._id === certificate._id ? certificate : item;
    });
    this.setData({ certificates: certificates });
  },

  getCertificate: function (id) {
    var list = this.data.certificates;
    for (var i = 0; i < list.length; i += 1) {
      if (list[i]._id === id) {
        return list[i];
      }
    }
    return null;
  },

  onThumbError: function (event) {
    var certificate = this.getCertificate(event.currentTarget.dataset.id);
    if (certificate) {
      certificate.imageError = true;
      this.updateCertificate(certificate);
    }
  },

  retryThumbnail: function (event) {
    var certificate = this.getCertificate(event.currentTarget.dataset.id);
    if (!certificate) {
      return;
    }
    if (certificate.storageMode === 'local') {
      var localDoc = localStore.get('certificates', certificate._id);
      certificate.localPath = localDoc ? localDoc.localPath : '';
      certificate.imageError = !certificate.localPath;
      this.updateCertificate(certificate);
      return;
    }
    certificate.imageError = false;
    certificate.localPath = '';
    this.updateCertificate(certificate);
    this.downloadThumbnail(certificate);
  },

  previewPhoto: function (event) {
    var self = this;
    var certificate = this.getCertificate(event.currentTarget.dataset.id);
    if (!certificate) {
      return;
    }

    this.ensureLocalPath(certificate)
      .then(function (path) {
        var urls = [];
        self.data.certificates.forEach(function (item) {
          if (item.localPath) {
            urls.push(item.localPath);
          }
        });
        if (urls.indexOf(path) === -1) {
          urls.unshift(path);
        }
        wx.previewImage({
          current: path,
          urls: urls
        });
      })
      .catch(function (error) {
        self.showError(error, '照片加载失败');
      });
  },

  ensureLocalPath: function (certificate) {
    var self = this;
    if (certificate.localPath) {
      return Promise.resolve(certificate.localPath);
    }

    if (!wx.cloud || !wx.cloud.downloadFile) {
      return Promise.reject({
        errMsg: '云存储不可用，请确认云开发已开通'
      });
    }

    return new Promise(function (resolve, reject) {
      wx.cloud.downloadFile({
        fileID: certificate.fileId,
        success: function (res) {
          certificate.localPath = res.tempFilePath;
          certificate.imageError = false;
          self.updateCertificate(certificate);
          resolve(res.tempFilePath);
        },
        fail: reject
      });
    });
  },

  saveToAlbum: function (filePath) {
    return new Promise(function (resolve, reject) {
      if (!wx.saveImageToPhotosAlbum) {
        reject({ errMsg: '当前环境不支持保存到相册' });
        return;
      }
      wx.saveImageToPhotosAlbum({
        filePath: filePath,
        success: resolve,
        fail: reject
      });
    });
  },

  downloadPhoto: function (event) {
    var self = this;
    var certificate = this.getCertificate(event.currentTarget.dataset.id);
    if (!certificate) {
      return;
    }

    wx.showLoading({ title: '准备下载', mask: true });
    this.ensureLocalPath(certificate)
      .then(function (path) {
        return self.saveToAlbum(path);
      })
      .then(function () {
        wx.hideLoading();
        wx.showToast({ title: '已保存到相册', icon: 'success' });
      })
      .catch(function (error) {
        wx.hideLoading();
        self.showError(error, '下载失败');
      });
  },

  downloadAll: function () {
    var self = this;
    if (this.data.downloading || !this.data.certificates.length) {
      return;
    }

    this.setData({ downloading: true });
    var list = this.data.certificates.slice();
    var index = 0;
    var saved = 0;

    function next() {
      if (index >= list.length) {
        wx.hideLoading();
        self.setData({ downloading: false });
        wx.showToast({
          title: '已保存 ' + saved + ' 张证书',
          icon: 'success'
        });
        return;
      }

      var certificate = list[index];
      index += 1;
      wx.showLoading({
        title: '正在保存 ' + index + '/' + list.length,
        mask: true
      });

      self
        .ensureLocalPath(certificate)
        .then(function (path) {
          return self.saveToAlbum(path);
        })
        .then(function () {
          saved += 1;
          next();
        })
        .catch(function (error) {
          wx.hideLoading();
          self.setData({ downloading: false });
          self.showError(error, '下载失败');
        });
    }

    next();
  },

  showError: function (error, fallback) {
    var message =
      (error && (error.errMsg || error.message)) ||
      fallback ||
      '操作失败，请稍后重试';

    if (message.indexOf('privacy') > -1) {
      wx.showModal({
        title: '需要隐私授权',
        content:
          '请在小程序后台配置“用户隐私保护指引”，声明相册和保存图片用途后重试。',
        showCancel: false,
        confirmColor: '#0B3D48'
      });
      return;
    }

    if (
      message.indexOf('auth deny') > -1 ||
      message.indexOf('authorize') > -1 ||
      message.indexOf('permission') > -1 ||
      message.indexOf('exceed') > -1
    ) {
      wx.showModal({
        title: '需要相册权限',
        content: '请在设置中允许保存图片到相册，然后重试。',
        confirmText: '去设置',
        confirmColor: '#0B3D48',
        success: function (res) {
          if (res.confirm) {
            wx.openSetting();
          }
        }
      });
      return;
    }

    if (message.indexOf('cancel') > -1) {
      return;
    }

    wx.showModal({
      title: fallback || '操作失败',
      content: message,
      showCancel: false,
      confirmColor: '#0B3D48'
    });
  },

  pickImages: function () {
    return new Promise(function (resolve, reject) {
      if (wx.chooseMedia) {
        wx.chooseMedia({
          count: 9,
          mediaType: ['image'],
          sourceType: ['album', 'camera'],
          sizeType: ['compressed'],
          success: function (res) {
            resolve(
              (res.tempFiles || []).map(function (file) {
                return {
                  path: file.tempFilePath,
                  size: file.size || 0
                };
              })
            );
          },
          fail: reject
        });
        return;
      }

      wx.chooseImage({
        count: 9,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
        success: function (res) {
          var paths = res.tempFilePaths || [];
          var sizes = res.tempFiles || [];
          resolve(
            paths.map(function (path, index) {
              return {
                path: path,
                size: (sizes[index] && sizes[index].size) || 0
              };
            })
          );
        },
        fail: reject
      });
    });
  },

  compressImage: function (path) {
    return new Promise(function (resolve) {
      if (!wx.compressImage) {
        resolve(path);
        return;
      }
      wx.compressImage({
        src: path,
        quality: 80,
        success: function (res) {
          resolve(res.tempFilePath || path);
        },
        fail: function () {
          resolve(path);
        }
      });
    });
  },

  choosePhoto: function () {
    var self = this;
    if (this.data.uploading) {
      return;
    }

    this.pickImages()
      .then(function (files) {
        if (!files.length) {
          return null;
        }

        var remaining = MAX_COUNT - self.data.certificates.length;
        if (remaining <= 0) {
          wx.showToast({
            title: '最多保存 ' + MAX_COUNT + ' 张证书',
            icon: 'none'
          });
          return null;
        }
        if (files.length > remaining) {
          files = files.slice(0, remaining);
          wx.showToast({
            title: '最多保存 ' + MAX_COUNT + ' 张，已选择前 ' + remaining + ' 张',
            icon: 'none'
          });
        }

        var valid = [];
        var rejected = 0;
        files.forEach(function (file) {
          if (file.size && file.size > MAX_BYTES) {
            rejected += 1;
          } else {
            valid.push(file);
          }
        });

        if (rejected > 0) {
          wx.showToast({
            title: rejected + ' 张超过 8MB，已跳过',
            icon: 'none'
          });
        }
        if (!valid.length) {
          return null;
        }

        self.uploadQueue(valid);
        return null;
      })
      .catch(function (error) {
        var message = (error && error.errMsg) || '打开相册失败';
        if (message.indexOf('cancel') > -1) {
          return;
        }
        if (
          message.indexOf('privacy') > -1 ||
          message.indexOf('auth deny') > -1 ||
          message.indexOf('authorize') > -1
        ) {
          message = '请允许访问相册/相机；正式发布前还需在小程序后台配置隐私保护指引。';
        }
        wx.showModal({
          title: '无法选择照片',
          content: message,
          showCancel: false,
          confirmColor: '#0B3D48'
        });
      });
  },

  uploadQueue: function (files) {
    var self = this;
    var index = 0;
    var success = 0;
    var failed = 0;

    this.setData({
      uploading: true,
      uploadProgress: '0/' + files.length
    });

    function next() {
      if (index >= files.length) {
        self.setData({
          uploading: false,
          uploadProgress: ''
        });
        if (failed > 0) {
          wx.showModal({
            title: '部分照片上传失败',
            content:
              '成功 ' + success + ' 张，失败 ' + failed + ' 张，请稍后重试。',
            showCancel: false,
            confirmColor: '#0B3D48'
          });
        } else {
          wx.showToast({
            title: '已上传 ' + success + ' 张',
            icon: 'success'
          });
        }
        return;
      }

      var file = files[index];
      index += 1;
      self.setData({
        uploadProgress: index + '/' + files.length
      });

      self
        .compressImage(file.path)
        .then(function (path) {
          return self.uploadOne(path, file.size);
        })
        .then(function (certificate) {
          success += 1;
          var certificates = [certificate].concat(self.data.certificates);
          self.setData({ certificates: certificates });
          next();
        })
        .catch(function () {
          failed += 1;
          next();
        });
    }

    next();
  },

  uploadOne: function (filePath, fileSize) {
    var self = this;
    var info = extensionInfo(filePath);

    if (this.data.storageMode === 'local') {
      return new Promise(function (resolve, reject) {
        wx.getFileSystemManager().saveFile({
          tempFilePath: filePath,
          success: function (res) {
            var doc = localStore.add('certificates', {
              fileId: '',
              mimeType: info.mimeType,
              fileSize: fileSize || 0,
              originalName: 'certificate.' + info.extension,
              localPath: res.savedFilePath,
              createdAt: new Date().toISOString()
            });
            if (!doc) {
              reject({ errMsg: '本机存储空间不足，证书记录保存失败' });
              return;
            }
            resolve(self.normalizeCertificate(doc));
          },
          fail: reject
        });
      });
    }

    var cloudPath =
      'certificates/' +
      Date.now() +
      '-' +
      Math.random().toString(36).slice(2, 10) +
      '.' +
      info.extension;

    return new Promise(function (resolve, reject) {
      wx.cloud.uploadFile({
        cloudPath: cloudPath,
        filePath: filePath,
        success: function (uploadResult) {
          var fileId = uploadResult.fileID;
          var database = wx.cloud.database();
          var data = {
            fileId: fileId,
            mimeType: info.mimeType,
            fileSize: fileSize || 0,
            originalName: 'certificate.' + info.extension,
            createdAt: database.serverDate()
          };

          database
            .collection(config.certificatesCollection)
            .add({ data: data })
            .then(function (res) {
              resolve(
                self.normalizeCertificate(
                  Object.assign({}, data, {
                    _id: res._id,
                    createdAt: new Date(),
                    localPath: filePath
                  })
                )
              );
            })
            .catch(function (error) {
              self.deleteCloudFile(fileId);
              reject(error);
            });
        },
        fail: reject
      });
    });
  },

  deleteCloudFile: function (fileId) {
    if (!fileId || !wx.cloud || !wx.cloud.deleteFile) {
      return;
    }
    wx.cloud.deleteFile({
      fileList: [fileId],
      fail: function () {
        // 文件清理失败不阻塞主流程。
      }
    });
  },

  removePhoto: function (event) {
    var self = this;
    var id = event.currentTarget.dataset.id;
    var certificate = this.getCertificate(id);
    if (!certificate || this.data.removingId) {
      return;
    }

    wx.showModal({
      title: '删除这张潜水证？',
      content: '照片会从当前保存位置永久删除，且无法恢复。',
      confirmText: '删除',
      confirmColor: '#A4563F',
      cancelText: '取消',
      success: function (res) {
        if (!res.confirm) {
          return;
        }
        self.setData({ removingId: id });

        if (certificate.storageMode === 'local') {
          localStore.remove('certificates', id);
          if (certificate.localPath && wx.getFileSystemManager) {
            try {
              wx.getFileSystemManager().removeSavedFile({
                filePath: certificate.localPath,
                fail: function () {}
              });
            } catch (error) {}
          }
          self.setData({
            removingId: '',
            certificates: self.data.certificates.filter(function (item) {
              return item._id !== id;
            })
          });
          wx.showToast({ title: '已删除', icon: 'success' });
          return;
        }

        wx.cloud
          .database()
          .collection(config.certificatesCollection)
          .doc(id)
          .remove()
          .then(function () {
            self.deleteCloudFile(certificate.fileId);
            self.setData({
              removingId: '',
              certificates: self.data.certificates.filter(function (item) {
                return item._id !== id;
              })
            });
            wx.showToast({ title: '已删除', icon: 'success' });
          })
          .catch(function (error) {
            self.setData({ removingId: '' });
            self.showError(error, '删除失败');
          });
      }
    });
  },

  retryLoad: function () {
    this.loadCertificates();
  }
});
