var plansUtil = require('../../utils/plans');
var format = require('../../utils/format');
var exportUtil = require('../../utils/export');
var tripExport = require('../../utils/trip-export');
var localStore = require('../../utils/local-store');

Page({
  data: {
    loading: true,
    loadError: '',
    plans: [],
    exporting: false,
    selecting: false,
    selectedCount: 0,
    localPlanCount: 0,
    uploadingLocal: false,
    exportCanvasHeight: 800,
    exportFormatVisible: false
  },

  onShow: function () {
    this.loadPlans();
  },

  onPullDownRefresh: function () {
    this.loadPlans(true);
  },

  loadPlans: function (fromPullDown) {
    var self = this;
    this.setData({
      loading: !this.data.plans.length,
      loadError: ''
    });

    plansUtil
      .fetchAllPlans()
      .then(function (items) {
        var normalized = (items || []).map(plansUtil.normalizePlan);
        var sorted = plansUtil.sortPlans(normalized);
        var today = format.getNowParts().date;
        var expandedMap = self._expandedPlanMap || {};

        sorted.forEach(function (plan, index) {
          plan.isPast =
            (plan.returnDate || plan.departDate || '') < today;
          plan.isNext =
            index === 0 &&
            (plan.returnDate || plan.departDate || '') >= today;
          plan.selected = false;
          plan.hasDetails = Boolean(
            (plan.itinerary && plan.itinerary.length) ||
              (plan.flights && plan.flights.length) ||
              (plan.costs && plan.costs.length)
          );
          var planKey = String(plan._id || plan.id || '');
          plan.expanded =
            planKey &&
            Object.prototype.hasOwnProperty.call(expandedMap, planKey)
              ? expandedMap[planKey]
              : !plan.isPast;
        });

        self.setData({
          loading: false,
          plans: sorted,
          selecting: false,
          selectedCount: 0,
          localPlanCount: sorted.filter(function (plan) {
            return plan.storageMode === 'local';
          }).length
        });
      })
      .catch(function (error) {
        var message =
          (error && (error.errMsg || error.message)) ||
          '读取潜水计划失败';
        if (message.indexOf('collection not exists') > -1) {
          message = '云数据库集合不存在，请先创建 dive_plans 集合';
        }
        self.setData({ loading: false, loadError: message });
      })
      .then(function () {
        if (fromPullDown) {
          wx.stopPullDownRefresh();
        }
      });
  },

  editPlan: function (event) {
    var id = event.currentTarget.dataset.id;
    wx.navigateTo({
      url: '/pages/plan/plan?id=' + encodeURIComponent(String(id))
    });
  },

  addPlan: function () {
    wx.navigateTo({
      url: '/pages/plan/plan'
    });
  },

  onPlanCardTap: function (event) {
    if (this.data.selecting) {
      this.togglePlanSelect(event);
      return;
    }
    this.editPlan(event);
  },

  togglePlanDetail: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var plan = this.data.plans[index];
    if (!plan) {
      return;
    }
    var expanded = !plan.expanded;
    var planKey = String(plan._id || plan.id || '');
    if (planKey) {
      this._expandedPlanMap = this._expandedPlanMap || {};
      this._expandedPlanMap[planKey] = expanded;
    }
    var patch = {};
    patch['plans[' + index + '].expanded'] = expanded;
    this.setData(patch);
  },

  uploadLocalPlans: function () {
    var self = this;
    if (this._uploadingLocal) {
      return;
    }

    var localPlans = localStore.list('plans');
    if (!localPlans.length) {
      this.loadPlans();
      return;
    }

    var cloudSourceIds = {};
    this.data.plans.forEach(function (plan) {
      if (plan.sourceLocalId) {
        cloudSourceIds[plan.sourceLocalId] = true;
      }
    });
    localPlans.forEach(function (plan) {
      if (plan._id && cloudSourceIds[plan._id]) {
        localStore.remove('plans', plan._id);
      }
    });
    var pending = localPlans.filter(function (plan) {
      return plan._id && !cloudSourceIds[plan._id];
    });

    if (!pending.length) {
      this.loadPlans();
      return;
    }

    wx.showModal({
      title: '上传本地计划到云端？',
      content:
        '将上传 ' + pending.length + ' 份本地计划，成功后移除本机副本。',
      confirmText: '上传',
      confirmColor: '#0B3D48',
      success: function (res) {
        if (!res.confirm) {
          return;
        }
        self._uploadingLocal = true;
        self.setData({ uploadingLocal: true });
        var done = 0;
        var failed = 0;

        function finish() {
          self._uploadingLocal = false;
          self.setData({ uploadingLocal: false });
          wx.hideLoading();
          self.loadPlans();
          if (failed) {
            wx.showModal({
              title: '部分计划上传失败',
              content:
                '成功 ' +
                done +
                ' 份，失败 ' +
                failed +
                ' 份，请检查网络后重试。',
              showCancel: false,
              confirmColor: '#0B3D48'
            });
          } else if (done) {
            wx.showToast({
              title: '已上传 ' + done + ' 份计划',
              icon: 'success'
            });
          }
        }

        function next(index) {
          if (index >= pending.length) {
            finish();
            return;
          }
          plansUtil
            .uploadLocalPlan(pending[index])
            .then(function (cloudId) {
              if (cloudId) {
                localStore.remove('plans', pending[index]._id);
                done += 1;
              } else {
                failed += 1;
              }
              next(index + 1);
            })
            .catch(function () {
              failed += 1;
              next(index + 1);
            });
        }

        wx.showLoading({ title: '上传到云端…', mask: true });
        next(0);
      }
    });
  },

  startSelect: function () {
    var plans = this.data.plans.map(function (plan) {
      return Object.assign({}, plan, { selected: false });
    });
    this.setData({
      selecting: true,
      selectedCount: 0,
      plans: plans
    });
  },

  cancelSelect: function () {
    var plans = this.data.plans.map(function (plan) {
      return Object.assign({}, plan, { selected: false });
    });
    this.setData({
      selecting: false,
      selectedCount: 0,
      plans: plans
    });
  },

  togglePlanSelect: function (event) {
    var id = event.currentTarget.dataset.id;
    var count = 0;
    var plans = this.data.plans.map(function (plan) {
      if (plan._id === id) {
        var selected = !plan.selected;
        if (selected) {
          count += 1;
        }
        return Object.assign({}, plan, { selected: selected });
      }
      if (plan.selected) {
        count += 1;
      }
      return plan;
    });
    this.setData({
      plans: plans,
      selectedCount: count
    });
  },

  buildExportText: function (plans) {
    var lines = ['潜水计划导出', ''];
    plans.forEach(function (plan) {
      var returnDate = plan.returnDate || '';
      if (
        returnDate &&
        plan.departDate &&
        returnDate.slice(0, 4) === plan.departDate.slice(0, 4)
      ) {
        returnDate = returnDate.slice(5);
      }
      var title =
        (plan.departDate || '') +
        (returnDate ? ' → ' + returnDate : '') +
        '  ' +
        (plan.destination || '未命名计划');
      lines.push('【' + title + '】');
      if (plan.shop) {
        lines.push('潜店：' + plan.shop);
      }

      if (plan.itinerary && plan.itinerary.length) {
        lines.push('每日安排：');
        plan.itinerary.forEach(function (day) {
          lines.push(
            '  ' +
              (day.dayLabel || '') +
              (day.dayLabel && day.text ? '  ' : '') +
              (day.text || '')
          );
        });
      }

      if (plan.flights && plan.flights.length) {
        lines.push('航班：');
        plan.flights.forEach(function (flight, index) {
          lines.push(
            '  ' +
              (index + 1) +
              '. ' +
              [
                flight.carrierLabel,
                flight.date,
                flight.time && flight.time + ' 起飞',
                flight.arrivalDate &&
                  flight.arrivalDateTimeShort + ' 到达',
                flight.duration
              ]
                .filter(Boolean)
                .join(' · ')
          );
        });
      }

      if (plan.bookings && plan.bookings.length) {
        lines.push('预定与待办：');
        plan.bookings.forEach(function (booking) {
          lines.push(
            '  ' +
              (booking.done ? '✓ ' : '○ ') +
              [booking.name, booking.detail].filter(Boolean).join(' · ')
          );
        });
      }

      if (plan.costs && plan.costs.length) {
        lines.push('费用：');
        plan.costs.forEach(function (cost) {
          lines.push(
            '  ' +
              cost.name +
              (cost.amountExpr
                ? '  ' + cost.amountExpr + ' = ¥' + cost.amount
                : '  ¥' + cost.amount)
          );
        });
        lines.push('  合计  ¥' + (Number(plan.totalCost) || 0));
      }
      lines.push('');
    });

    return lines.join('\n');
  },

  exportSelected: function () {
    var self = this;
    if (this.data.exporting) {
      return;
    }
    var selected = this.data.plans.filter(function (plan) {
      return plan.selected;
    });
    if (!selected.length) {
      wx.showToast({ title: '请先选择计划', icon: 'none' });
      return;
    }
    this.setData({ exportFormatVisible: true });
  },

  closeExportFormat: function () {
    if (this.data.exporting) {
      return;
    }
    this.setData({ exportFormatVisible: false });
  },

  noop: function () {},

  selectedPlans: function () {
    return this.data.plans.filter(function (plan) {
      return plan.selected;
    });
  },

  exportAsImage: function () {
    var self = this;
    if (this.data.exporting) {
      return;
    }
    var selected = this.selectedPlans();
    if (!selected.length) {
      this.setData({ exportFormatVisible: false });
      wx.showToast({ title: '请先选择计划', icon: 'none' });
      return;
    }

    this.setData({
      exportFormatVisible: false,
      exporting: true
    });

    tripExport.exportImages(this, selected, function (error, savedCount) {
      self.setData({ exporting: false });
      if (error) {
        var message =
          (error && (error.errMsg || error.message)) || '导出失败';
        var denied = /auth|authorize|deny|album/i.test(message);
        wx.showModal({
          title: '导出图片失败',
          content: denied
            ? '需要相册权限才能保存图片，请在设置中允许访问相册。'
            : message +
              (savedCount ? '（已保存 ' + savedCount + ' 张）' : ''),
          showCancel: denied,
          confirmText: denied ? '去设置' : '知道了',
          confirmColor: '#0B3D48',
          success: function (res) {
            if (denied && res.confirm) {
              wx.openSetting({});
            }
          }
        });
        return;
      }
      wx.showToast({
        title: '已保存 ' + savedCount + ' 张行程图片',
        icon: 'success'
      });
    });
  },

  exportAsPdf: function () {
    var self = this;
    if (this.data.exporting) {
      return;
    }
    var selected = this.selectedPlans();
    if (!selected.length) {
      this.setData({ exportFormatVisible: false });
      wx.showToast({ title: '请先选择计划', icon: 'none' });
      return;
    }

    this.setData({
      exportFormatVisible: false,
      exporting: true
    });

    tripExport.exportPdf(this, selected, function (error, filePath) {
      if (error) {
        self.setData({ exporting: false });
        wx.showModal({
          title: '导出 PDF 失败',
          content:
            (error && (error.errMsg || error.message)) || '请稍后重试',
          showCancel: false,
          confirmColor: '#0B3D48'
        });
        return;
      }

      tripExport.openPdf(filePath, function (openError) {
        self.setData({ exporting: false });
        if (openError) {
          wx.showModal({
            title: 'PDF 已生成',
            content:
              '文件已生成但无法直接打开，可以稍后在微信中转发。',
            showCancel: false,
            confirmColor: '#0B3D48'
          });
        }
      });
    });
  },

  exportAsText: function () {
    var self = this;
    if (this.data.exporting) {
      return;
    }
    var selected = this.selectedPlans();
    if (!selected.length) {
      this.setData({ exportFormatVisible: false });
      wx.showToast({ title: '请先选择计划', icon: 'none' });
      return;
    }

    this.setData({
      exportFormatVisible: false,
      exporting: true
    });
    exportUtil.shareTextFile(
      this.buildExportText(selected),
      '潜水计划.txt',
      function () {
        self.setData({ exporting: false });
      }
    );
  },

  retry: function () {
    this.loadPlans();
  }
});
