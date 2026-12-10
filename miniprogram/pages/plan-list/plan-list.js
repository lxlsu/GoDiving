var plansUtil = require('../../utils/plans');
var format = require('../../utils/format');
var exportUtil = require('../../utils/export');

Page({
  data: {
    loading: true,
    loadError: '',
    plans: [],
    exporting: false,
    selecting: false,
    selectedCount: 0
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

        sorted.forEach(function (plan, index) {
          plan.isPast =
            (plan.returnDate || plan.departDate || '') < today;
          plan.isNext =
            index === 0 &&
            (plan.returnDate || plan.departDate || '') >= today;
          plan.selected = false;
        });

        self.setData({
          loading: false,
          plans: sorted,
          selecting: false,
          selectedCount: 0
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
        lines.push('预定：');
        plan.bookings.forEach(function (booking) {
          lines.push(
            '  ' +
              (booking.done ? '✓ ' : '○ ') +
              [booking.name, booking.detail].filter(Boolean).join(' · ')
          );
        });
      }

      if (plan.todos && plan.todos.length) {
        lines.push('TODO：');
        plan.todos.forEach(function (todo) {
          lines.push('  ' + (todo.done ? '✓ ' : '○ ') + todo.text);
        });
      }

      if (plan.costs && plan.costs.length) {
        lines.push('费用：');
        plan.costs.forEach(function (cost) {
          lines.push('  ' + cost.name + '  ¥' + cost.amount);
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

    this.setData({ exporting: true });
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
