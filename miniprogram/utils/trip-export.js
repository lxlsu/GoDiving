/**
 * 潜水行程导出：把计划绘制到 canvas，再导出为图片或 PDF。
 *
 * - 图片：canvas → JPG → 保存到相册
 * - PDF：canvas → JPG → 嵌入 PDF 页面 → 打开/转发
 */

var CANVAS_WIDTH = 750;
var PADDING = 46;

var STYLES = {
  kicker: { size: 20, line: 26, gap: 8, color: '#a18b65', indent: 0, bold: false, gapTop: 0 },
  title: { size: 44, line: 56, gap: 10, color: '#123b3e', indent: 0, bold: true, gapTop: 4 },
  meta: { size: 25, line: 36, gap: 2, color: '#5f7a71', indent: 0, bold: false, gapTop: 0 },
  section: { size: 27, line: 34, gap: 6, color: '#0b5661', indent: 0, bold: true, gapTop: 30 },
  row: { size: 23, line: 33, gap: 2, color: '#3d5b56', indent: 22, bold: false, gapTop: 0 },
  total: { size: 26, line: 36, gap: 2, color: '#8f7442', indent: 22, bold: true, gapTop: 10 },
  footer: { size: 19, line: 28, gap: 0, color: '#95a59d', indent: 0, bold: false, gapTop: 34 }
};

function pad2(value) {
  return value < 10 ? '0' + value : String(value);
}

function todayLabel() {
  var now = new Date();
  return (
    now.getFullYear() +
    '-' +
    pad2(now.getMonth() + 1) +
    '-' +
    pad2(now.getDate())
  );
}

function wrapText(ctx, text, maxWidth, fontSize) {
  ctx.setFontSize(fontSize);
  var source = String(text === undefined || text === null ? '' : text);
  var chars = source.split('');
  var lines = [];
  var current = '';

  for (var i = 0; i < chars.length; i += 1) {
    var ch = chars[i];
    if (ch === '\n') {
      lines.push(current);
      current = '';
      continue;
    }
    var test = current + ch;
    if (current && ctx.measureText(test).width > maxWidth) {
      lines.push(current);
      current = ch;
    } else {
      current = test;
    }
  }

  if (current) {
    lines.push(current);
  }
  if (!lines.length) {
    lines.push('');
  }
  return lines;
}

function buildItems(plan) {
  var items = [];
  var flights = Array.isArray(plan.flights) ? plan.flights : [];
  var bookings = Array.isArray(plan.bookings) ? plan.bookings : [];
  var costs = Array.isArray(plan.costs) ? plan.costs : [];
  var itinerary = Array.isArray(plan.itinerary) ? plan.itinerary : [];

  items.push({ type: 'kicker', text: 'DIVE PLAN · 潜水行程' });
  items.push({
    type: 'title',
    text: plan.destination || '未命名潜水计划'
  });
  if (plan.dateRangeLabel) {
    items.push({ type: 'meta', text: plan.dateRangeLabel });
  }
  if (plan.shop) {
    items.push({ type: 'meta', text: '潜店 · ' + plan.shop });
  }
  if (plan.taskSummary) {
    items.push({ type: 'meta', text: plan.taskSummary });
  }

  if (itinerary.length) {
    items.push({ type: 'section', text: '每日安排' });
    itinerary.forEach(function (day) {
      items.push({
        type: 'row',
        text:
          (day.dayLabel || '') +
          (day.dayLabel && day.text ? '　' : '') +
          (day.text || '')
      });
    });
  }

  if (flights.length) {
    items.push({ type: 'section', text: '航班' });
    flights.forEach(function (flight, index) {
      var departText = [flight.departDay, flight.departClock]
        .filter(Boolean)
        .join(' ');
      var arrivalText = [flight.arrivalDay, flight.arrivalClock]
        .filter(Boolean)
        .join(' ');
      var parts = [
        flight.carrierLabel,
        flight.from && flight.to
          ? flight.from + ' → ' + flight.to
          : flight.from || flight.to,
        departText && '起飞 ' + departText,
        arrivalText &&
          '到达 ' +
            arrivalText +
            (flight.dayLabel ? '（' + flight.dayLabel + '）' : ''),
        flight.duration
      ].filter(Boolean);
      items.push({
        type: 'row',
        text: index + 1 + '. ' + parts.join(' · ')
      });
    });
  }

  if (bookings.length) {
    items.push({ type: 'section', text: '预定与待办' });
    bookings.forEach(function (booking) {
      items.push({
        type: 'row',
        text:
          (booking.done ? '✓ ' : '○ ') +
          [booking.name, booking.detail].filter(Boolean).join(' · ')
      });
    });
  }

  if (costs.length) {
    items.push({ type: 'section', text: '费用' });
    costs.forEach(function (cost) {
      var amount = Number(cost.amount) || 0;
      items.push({
        type: 'row',
        text:
          (cost.name || '其他') +
          (cost.amountExpr
            ? '  ' + cost.amountExpr + ' = ¥' + amount
            : '  ¥' + amount)
      });
    });
    items.push({
      type: 'total',
      text: '合计  ¥' + (Number(plan.totalCost) || 0)
    });
  }

  items.push({
    type: 'footer',
    text: '由「潜水日志」导出 · ' + todayLabel()
  });

  return items;
}

function layoutPlan(ctx, plan) {
  var items = buildItems(plan);
  var y = PADDING + 24;
  var maxWidth = CANVAS_WIDTH - PADDING * 2;

  var laid = items.map(function (item) {
    var style = STYLES[item.type] || STYLES.row;
    y += style.gapTop || 0;
    var lines = wrapText(
      ctx,
      item.text,
      maxWidth - style.indent,
      style.size
    );
    var laidItem = {
      type: item.type,
      text: item.text,
      style: style,
      lines: lines,
      y: y,
      height: lines.length * style.line
    };
    y += laidItem.height + style.gap;
    return laidItem;
  });

  return {
    items: laid,
    height: Math.ceil(y + PADDING)
  };
}

function drawLines(ctx, laid) {
  var style = laid.style;
  ctx.setFillStyle(style.color);
  ctx.setFontSize(style.size);
  ctx.setTextAlign('left');
  laid.lines.forEach(function (line, index) {
    var x = PADDING + style.indent;
    var baseline = laid.y + index * style.line + style.size * 0.82;
    ctx.fillText(line, x, baseline);
    if (style.bold && line) {
      ctx.fillText(line, x + 0.7, baseline);
    }
  });
}

/**
 * 把标准 2D context 包装成旧版 canvas API，
 * 这样同一套绘制代码可以同时用于离屏 2D canvas 和页面 canvas。
 */
function adaptContext(ctx) {
  return {
    _ctx: ctx,
    _fontSize: 20,
    _fontFamily: '"PingFang SC", "Songti SC", Georgia, serif',
    setFillStyle: function (color) {
      ctx.fillStyle = color;
    },
    setStrokeStyle: function (color) {
      ctx.strokeStyle = color;
    },
    setLineWidth: function (width) {
      ctx.lineWidth = width;
    },
    setFontSize: function (size) {
      this._fontSize = size;
      ctx.font =
        'normal 500 ' + size + 'px ' + this._fontFamily;
    },
    setTextAlign: function (align) {
      ctx.textAlign = align;
    },
    measureText: function (text) {
      return ctx.measureText(String(text));
    },
    fillRect: function (x, y, w, h) {
      ctx.fillRect(x, y, w, h);
    },
    fillText: function (text, x, y) {
      ctx.fillText(String(text), x, y);
    },
    beginPath: function () {
      ctx.beginPath();
    },
    moveTo: function (x, y) {
      ctx.moveTo(x, y);
    },
    lineTo: function (x, y) {
      ctx.lineTo(x, y);
    },
    stroke: function () {
      ctx.stroke();
    }
  };
}

function createContext(canvas) {
  var ctx = canvas.getContext('2d');
  return adaptContext(ctx);
}

function drawPlan(ctx, layout) {
  ctx.setFillStyle('#f3f1e9');
  ctx.fillRect(0, 0, CANVAS_WIDTH, layout.height);

  ctx.setFillStyle('#b89b67');
  ctx.fillRect(PADDING, PADDING - 6, 54, 4);

  layout.items.forEach(function (laid) {
    if (laid.type === 'section') {
      ctx.setStrokeStyle('rgba(16, 42, 46, 0.14)');
      ctx.setLineWidth(1);
      ctx.beginPath();
      ctx.moveTo(PADDING, laid.y - 8);
      ctx.lineTo(CANVAS_WIDTH - PADDING, laid.y - 8);
      ctx.stroke();
    }
    drawLines(ctx, laid);
  });

  ctx.setFillStyle('rgba(16, 42, 46, 0.12)');
  ctx.fillRect(PADDING, layout.height - PADDING, CANVAS_WIDTH - PADDING * 2, 2);
}

function once(fn) {
  var called = false;
  return function (a, b) {
    if (called) {
      return;
    }
    called = true;
    fn(a, b);
  };
}

function renderPlan(host, plan, done) {
  var callback = once(done);
  var finished = false;
  var watchdog = null;
  var layout = null;
  var canvas = null;
  var context = null;
  var height = 0;

  function finish(error, image) {
    if (finished) {
      return;
    }
    finished = true;
    if (watchdog) {
      clearTimeout(watchdog);
    }
    callback(error, image);
  }

  // 任何一步回调没有触发时，保证界面能恢复可操作状态。
  watchdog = setTimeout(function () {
    finish({ errMsg: '生成图片超时，请重试' });
  }, 12000);

  // 先用一个临时画布测量排版高度。
  try {
    var measureCanvas = wx.createOffscreenCanvas({
      type: '2d',
      width: CANVAS_WIDTH,
      height: 200
    });
    layout = layoutPlan(createContext(measureCanvas), plan);
  } catch (error) {
    // 不支持离屏 2D 时退回页面 canvas 测量。
    try {
      layout = layoutPlan(
        wx.createCanvasContext(host.canvasId),
        plan
      );
    } catch (measureError) {
      finish(measureError || { errMsg: '排版失败' });
      return;
    }
  }

  height = Math.max(600, layout.height);

  function exportCanvas(targetCanvas, targetContext) {
    try {
      drawPlan(targetContext, layout);
    } catch (error) {
      finish(error || { errMsg: '绘制失败' });
      return;
    }

    setTimeout(function () {
      var options = {
        x: 0,
        y: 0,
        width: CANVAS_WIDTH,
        height: height,
        destWidth: 1500,
        destHeight: Math.round((1500 / CANVAS_WIDTH) * height),
        fileType: 'jpg',
        quality: 0.92,
        success: function (res) {
          finish(null, {
            filePath: res.tempFilePath,
            width: 1500,
            height: Math.round((1500 / CANVAS_WIDTH) * height)
          });
        },
        fail: function (error) {
          finish(error || { errMsg: '生成图片失败' });
        }
      };
      if (targetCanvas) {
        options.canvas = targetCanvas;
      } else {
        options.canvasId = host.canvasId;
      }
      wx.canvasToTempFilePath(options);
    }, 200);
  }

  // 优先使用离屏 2D canvas，避免页面 canvas 尺寸未生效导致截图空白。
  try {
    canvas = wx.createOffscreenCanvas({
      type: '2d',
      width: CANVAS_WIDTH,
      height: height
    });
    context = createContext(canvas);
    exportCanvas(canvas, context);
    return;
  } catch (error) {
    canvas = null;
    context = null;
  }

  host.setData({ exportCanvasHeight: height }, function () {
    setTimeout(function () {
      var fallbackContext;
      try {
        fallbackContext = wx.createCanvasContext(host.canvasId);
      } catch (error) {
        finish(error || { errMsg: '绘制失败' });
        return;
      }
      exportCanvas(null, fallbackContext);
    }, 80);
  });
}

function saveImage(filePath, callback) {
  wx.saveImageToPhotosAlbum({
    filePath: filePath,
    success: function () {
      callback(null);
    },
    fail: function (error) {
      callback(error || { errMsg: '保存到相册失败' });
    }
  });
}

function readFileBytes(filePath, callback) {
  wx.getFileSystemManager().readFile({
    filePath: filePath,
    success: function (res) {
      callback(null, res.data);
    },
    fail: function (error) {
      callback(error || { errMsg: '读取图片失败' });
    }
  });
}

function asciiBytes(text) {
  var source = String(text);
  var out = new Uint8Array(source.length);
  for (var i = 0; i < source.length; i += 1) {
    out[i] = source.charCodeAt(i) & 0xff;
  }
  return out;
}

function concatBytes(chunks) {
  var total = 0;
  var i;
  for (i = 0; i < chunks.length; i += 1) {
    total += chunks[i].length;
  }
  var out = new Uint8Array(total);
  var offset = 0;
  for (i = 0; i < chunks.length; i += 1) {
    out.set(chunks[i], offset);
    offset += chunks[i].length;
  }
  return out;
}

function padOffset(value) {
  var text = String(value);
  while (text.length < 10) {
    text = '0' + text;
  }
  return text;
}

function buildPdf(pageImages) {
  var chunks = [];
  var totalLength = 0;
  var offsets = {};

  function push(bytes) {
    chunks.push(bytes);
    totalLength += bytes.length;
  }

  push(asciiBytes('%PDF-1.4\n'));

  var objectCount = 2 + pageImages.length * 3;
  var kids = [];
  var index;

  for (index = 0; index < pageImages.length; index += 1) {
    kids.push(3 + index * 3 + ' 0 R');
  }

  var objects = [];
  objects[1] = asciiBytes('<< /Type /Catalog /Pages 2 0 R >>');
  objects[2] = asciiBytes(
    '<< /Type /Pages /Count ' +
      pageImages.length +
      ' /Kids [' +
      kids.join(' ') +
      '] >>'
  );

  pageImages.forEach(function (image, i) {
    var pageObj = 3 + i * 3;
    var contentObj = pageObj + 1;
    var imageObj = pageObj + 2;
    var pageWidth = 595;
    var pageHeight = Math.round(
      (pageWidth / image.width) * image.height
    );
    var content =
      'q\n' +
      pageWidth +
      ' 0 0 ' +
      pageHeight +
      ' 0 0 cm\n/Im0 Do\nQ\n';

    objects[pageObj] = asciiBytes(
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' +
        pageWidth +
        ' ' +
        pageHeight +
        '] /Resources << /XObject << /Im0 ' +
        imageObj +
        ' 0 R >> >> /Contents ' +
        contentObj +
        ' 0 R >>'
    );

    var contentBytes = asciiBytes(content);
    objects[contentObj] = concatBytes([
      asciiBytes(
        '<< /Length ' + contentBytes.length + ' >>\nstream\n'
      ),
      contentBytes,
      asciiBytes('endstream')
    ]);

    objects[imageObj] = concatBytes([
      asciiBytes(
        '<< /Type /XObject /Subtype /Image /Width ' +
          image.width +
          ' /Height ' +
          image.height +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
          image.bytes.length +
          ' >>\nstream\n'
      ),
      new Uint8Array(image.bytes),
      asciiBytes('\nendstream')
    ]);
  });

  for (index = 1; index <= objectCount; index += 1) {
    offsets[index] = totalLength;
    push(asciiBytes(index + ' 0 obj\n'));
    push(objects[index]);
    push(asciiBytes('\nendobj\n'));
  }

  var xrefOffset = totalLength;
  var xref = 'xref\n0 ' + (objectCount + 1) + '\n0000000000 65535 f \n';
  for (index = 1; index <= objectCount; index += 1) {
    xref += padOffset(offsets[index]) + ' 00000 n \n';
  }
  xref +=
    'trailer\n<< /Size ' +
    (objectCount + 1) +
    ' /Root 1 0 R >>\nstartxref\n' +
    xrefOffset +
    '\n%%EOF';

  push(asciiBytes(xref));

  return concatBytes(chunks);
}

function openPdf(filePath, callback) {
  wx.openDocument({
    filePath: filePath,
    fileType: 'pdf',
    showMenu: true,
    success: function () {
      callback(null);
    },
    fail: function (error) {
      callback(error || { errMsg: '打开 PDF 失败' });
    }
  });
}

function exportPdf(host, plans, callback) {
  var images = [];
  var cursor = 0;

  function next() {
    if (cursor >= plans.length) {
      writePdf(images, callback);
      return;
    }
    renderPlan(host, plans[cursor], function (error, image) {
      if (error) {
        callback(error);
        return;
      }
      images.push(image);
      cursor += 1;
      next();
    });
  }

  next();
}

function writePdf(images, callback) {
  var loaded = [];
  var index = 0;

  function next() {
    if (index >= images.length) {
      var bytes = buildPdf(loaded);
      var filePath =
        (wx.env.USER_DATA_PATH || '') + '/dive-plan.pdf';
      wx.getFileSystemManager().writeFile({
        filePath: filePath,
        data: bytes.buffer,
        success: function () {
          callback(null, filePath);
        },
        fail: function (error) {
          callback(error || { errMsg: '写入 PDF 失败' });
        }
      });
      return;
    }
    var image = images[index];
    readFileBytes(image.filePath, function (error, data) {
      if (error) {
        callback(error);
        return;
      }
      loaded.push({
        bytes: new Uint8Array(data),
        width: image.width,
        height: image.height
      });
      index += 1;
      next();
    });
  }

  next();
}

function exportImage(host, plan, callback) {
  renderPlan(host, plan, function (error, image) {
    if (error) {
      callback(error);
      return;
    }
    saveImage(image.filePath, function (saveError) {
      if (saveError) {
        callback(saveError, image.filePath);
        return;
      }
      callback(null, image.filePath);
    });
  });
}

function exportImages(host, plans, callback) {
  var total = plans.length;
  var saved = 0;

  function step(index) {
    if (index >= total) {
      callback(null, saved);
      return;
    }
    renderPlan(host, plans[index], function (error, image) {
      if (error) {
        callback(error, saved);
        return;
      }
      saveImage(image.filePath, function (saveError) {
        if (saveError) {
          callback(saveError, saved);
          return;
        }
        saved += 1;
        step(index + 1);
      });
    });
  }

  if (!total) {
    callback(null, 0);
    return;
  }
  step(0);
}

module.exports = {
  exportImage: exportImage,
  exportImages: exportImages,
  exportPdf: exportPdf,
  openPdf: openPdf,
  saveImage: saveImage
};