/**
 * open-data-context/index.js — 隔离的开放数据域排行榜渲染
 * 禁止 require 主域任何模块；只使用平台开放数据域允许的 API 与 sharedCanvas。
 * 微信：wx.getFriendCloudStorage；抖音：tt.getCloudStorageByRelation(type:'friend')。
 */
(function () {
  var api = null;
  if (typeof wx !== 'undefined' && wx) api = wx;
  else if (typeof tt !== 'undefined' && tt) api = tt;
  if (!api || typeof api.getSharedCanvas !== 'function') return;

  var shared = api.getSharedCanvas();
  var ctx = shared.getContext('2d');
  var C = {
    red: '#d92b2b', deepRed: '#9e1b1b', gold: '#f5c542',
    lightGold: '#ffe08a', cream: '#fff8ec', muted: '#c8b8a6', ink: '#2a1520'
  };
  var FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Heiti SC",sans-serif';
  var NUM = 'Arial,"Helvetica Neue",sans-serif';
  var W = 400, H = 440;

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, align, bold, font) {
    ctx.font = (bold ? 'bold ' : '') + size + 'px ' + (font || FONT);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function clear() {
    // 已按 dpr 设置变换，逻辑尺寸 W×H 即覆盖整块物理画布
    ctx.clearRect(0, 0, W, H);
  }

  function drawBase(title, subtitle) {
    clear();
    ctx.fillStyle = 'rgba(11,10,31,.94)';
    roundRect(0, 0, W, H, 14);
    ctx.fill();
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 2;
    roundRect(2, 2, W - 4, H - 4, 12);
    ctx.stroke();
    text('✦ ' + title + ' ✦', W / 2, 40, 24, C.lightGold, 'center', true);
    text(subtitle, W / 2, 70, 12, C.muted);
    ctx.strokeStyle = 'rgba(245,197,66,.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(28, 88);
    ctx.lineTo(W - 28, 88);
    ctx.stroke();
  }

  function drawRows(rows) {
    for (var i = 0; i < rows.length; i++) {
      var y = 112 + i * 29;
      var rank = i + 1;
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(158,27,27,.2)';
        roundRect(20, y - 13, W - 40, 26, 5);
        ctx.fill();
      }
      var medal = rank === 1 ? '#ffe08a' : (rank === 2 ? '#d8dce8' : (rank === 3 ? '#e0a46c' : C.muted));
      text(String(rank), 40, y, 14, medal, 'center', true, NUM);
      var nickname = rows[i].nickname || '福友';
      if (nickname.length > 11) nickname = nickname.slice(0, 10) + '…';
      text(nickname, 66, y, 13, C.cream, 'left');
      text(String(rows[i].score), W - 38, y, 15, C.lightGold, 'right', true, NUM);
    }
    text('仅展示同玩好友的公开成绩', W / 2, H - 24, 11, C.muted);
  }

  function drawMessage(title, line1, line2, line3) {
    drawBase(title, '2027 丁未羊年 · 无尽闯关接福');
    text(line1, W / 2, 202, 15, C.cream, 'center', true);
    if (line2) text(line2, W / 2, 234, 12, C.muted);
    if (line3) text(line3, W / 2, 262, 11, C.gold);
  }

  function parseRows(list, key) {
    var rows = [];
    if (!list || !list.length) return rows;
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var score = 0;
      var kvs = item.KVDataList || [];
      for (var j = 0; j < kvs.length; j++) {
        if (kvs[j].key === key) {
          var n = parseInt(kvs[j].value, 10);
          if (!isNaN(n) && n >= 0) score = n;
          break;
        }
      }
      if (score > 0) rows.push({ nickname: item.nickname || '福友', score: score });
    }
    rows.sort(function (a, b) { return b.score - a.score; });
    return rows.slice(0, 10);
  }

  function loadList(key) {
    var onSuccess = function (res) {
      var rows = parseRows(res && res.data, key);
      drawBase('好友福榜', '2027 丁未羊年 · 无尽闯关接福');
      if (rows.length) drawRows(rows);
      else drawMessage('好友福榜', '暂无好友成绩', '点击「开始寻福」冲击榜单');
    };
    var onFail = function (err) {
      var errno = err && err.errno !== undefined ? err.errno : (err && err.errCode);
      var msg = err && (err.errMsg || err.message) ? (err.errMsg || err.message) : '';
      console.error('[rank] getFriendCloudStorage fail:', errno, msg);
      // 按微信官方用户隐私保护指引的错误码精确区分：声明未生效 / 未同意授权 / 网络异常
      if (errno === -12034 || errno === 112 || errno === 1025 || errno === 1026 ||
          /no privacy api permission|announce your privacy usage|not declared/i.test(msg)) {
        drawMessage('好友福榜', '隐私声明尚未生效',
          '请在后台完成隐私保护指引，并将网络类型改为「联网」',
          '生效后点击榜单区域即可重新加载');
      } else if (errno === 104 || /not authorized/i.test(msg)) {
        drawMessage('好友福榜', '需要先同意隐私授权',
          '同意官方隐私弹窗后即可查看好友成绩',
          '点击榜单区域重新加载');
      } else if (/timeout|network|internet/i.test(msg)) {
        drawMessage('好友福榜', '网络连接不稳定',
          '请检查网络或稍后再试',
          '点击榜单区域重新加载');
      } else {
        drawMessage('好友福榜', '好友成绩暂时无法加载',
          '请稍后重试，本地最高分仍可正常记录',
          '点击榜单区域重新加载');
      }
    };
    try {
      if (typeof api.getFriendCloudStorage === 'function') {
        // 微信开放数据域
        api.getFriendCloudStorage({ keyList: [key], success: onSuccess, fail: onFail });
      } else if (typeof api.getCloudStorageByRelation === 'function') {
        // 抖音开放数据域
        api.getCloudStorageByRelation({
          type: 'friend', keyList: [key], success: onSuccess, fail: onFail
        });
      } else {
        drawMessage('好友福榜', '当前宿主不支持好友排行', '本地最高分记录仍可正常游玩');
      }
    } catch (e) {
      onFail();
    }
  }

  if (typeof api.onMessage === 'function') {
    api.onMessage(function (data) {
      if (!data || data.type === 'hideRank') { clear(); return; }
      if (data.type === 'showRank') {
        var dpr = Math.min(3, Math.max(1, Number(data.dpr) || 1));
        // 主域已按 dpr 放大 sharedCanvas，这里同步变换保证榜单文字高清
        if (typeof ctx.setTransform === 'function') ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        else ctx.scale(dpr, dpr);
        // 同步绘制占位，避免主域首帧 drawImage 出现黑块
        drawMessage('好友福榜', '好友成绩加载中…', '');
        loadList(data.key || 'score');
      }
    });
  }
})();
