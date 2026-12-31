/**
 * js/game/ui.js — Canvas 版 HUD / 关卡进度 / 开始 / 暂停 / 结束 / 排行榜界面与按钮命中检测
 * 微信小游戏无 DOM，所有界面均在 Canvas 内绘制。
 */
var cfg = require('../core/config.js');
var wp = require('../core/weapons.js');
var ageBadge = require('../render/ageBadge.js');
var sprites = require('../render/sprites.js');
var app = require('../../app.js');
var C = cfg.C;
var FONT = cfg.FONT;
var TITLE_FONT = cfg.TITLE_FONT || FONT;
var NUM_FONT = cfg.NUM_FONT;
var W = cfg.W, H = cfg.H;

var RANK_RECT = { x: 40, y: 100, w: 400, h: 440 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, font, bold) {
  ctx.font = (bold ? 'bold ' : '') + size + 'px ' + (font || FONT);
  ctx.fillStyle = color;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function getButtons(state, opts) {
  opts = opts || {};
  if (state === 'start') {
    return [
      { id: 'start', x: 100, y: 356, w: 280, h: 54, label: '开始寻福', style: 'gold' },
      { id: 'rank', x: 140, y: 422, w: 200, h: 42, label: '本机成绩', style: 'ghost' }
    ];
  }
  if (state === 'pause') {
    return [
      { id: 'resume', x: 130, y: 306, w: 220, h: 48, label: '继续游戏', style: 'gold' },
      { id: 'restart', x: 140, y: 366, w: 200, h: 42, label: '重新开始', style: 'red' },
      { id: 'exit', x: 160, y: 418, w: 160, h: 40, label: '返回主界面', style: 'ghost' }
    ];
  }
  if (state === 'over') {
    var buttons = [];
    var restartY = opts.canRevive ? 390 : 356;
    // 复活按钮位于「重新开始」上方，仅单局首次死亡且广告有填充时出现
    if (opts.canRevive) {
      buttons.push({ id: 'revive', x: 96, y: 334, w: 288, h: 48, label: '看广告复活', style: 'reward' });
    }
    buttons.push({ id: 'restart', x: 120, y: restartY, w: 240, h: 46, label: '重新开始', style: 'gold' });
    // 有填充时显示可点按钮；已使用后显示置灰按钮；无填充且未使用时隐藏
    if (opts.canDouble || opts.doubled) {
      buttons.push({
        id: 'double', x: 96, y: restartY + 56, w: 288, h: 44,
        label: '看广告得双倍分数', style: opts.doubled ? 'disabled' : 'reward'
      });
    }
    buttons.push({ id: 'rank', x: 82, y: restartY + 110, w: 150, h: 38, label: '本机成绩', style: 'ghost' });
    buttons.push({ id: 'exit', x: 248, y: restartY + 110, w: 150, h: 38, label: '返回主界面', style: 'ghost' });
    return buttons;
  }
  if (state === 'rank') {
    return [{ id: 'closeRank', x: 130, y: 554, w: 220, h: 44, label: '返回', style: 'gold' }];
  }
  return [
    { id: 'pause', x: 430, y: 100, w: 36, h: 36, label: 'II', style: 'icon' },
    { id: 'mute', x: 430, y: 144, w: 36, h: 36, label: opts.muted ? '×' : '♪', style: 'icon' }
  ];
}

/** 开始界面合规入口热区：8+ 适龄提示图标与底部隐私保护指引 */
function getComplianceButtons() {
  var ar = ageBadge.RECT;
  return [
    { id: 'age', x: ar.x, y: ar.y, w: ar.w, h: ar.h },
    { id: 'privacy', x: 90, y: 504, w: 300, h: 28 }
  ];
}

/** 合规说明弹层按钮 */
function getComplianceDialogButtons() {
  return [{ id: 'closeCompliance', x: 120, y: 540, w: 240, h: 42, label: '我知道了', style: 'gold' }];
}

function hitTest(x, y, buttons) {
  for (var i = 0; i < buttons.length; i++) {
    var b = buttons[i];
    if (b.style === 'disabled') continue;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}

function drawButton(ctx, b) {
  ctx.save();
  if (b.style === 'icon') {
    ctx.fillStyle = 'rgba(42,21,32,.92)';
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 6);
    ctx.fill();
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 15, C.lightGold, 'center', NUM_FONT, true);
    ctx.restore();
    return;
  }
  if (b.style === 'disabled') {
    ctx.fillStyle = '#3b3039';
    ctx.strokeStyle = '#6b5e68';
    ctx.lineWidth = 1.5;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 14, '#9c9098', 'center', FONT, true);
    ctx.restore();
    return;
  }
  var fill = C.gold, stroke = '#fff2c2', fg = C.ink, shadow = C.deepRed;
  if (b.style === 'red') { fill = C.red; stroke = C.lightGold; fg = C.cream; shadow = '#6e1018'; }
  if (b.style === 'reward') { fill = '#e54545'; stroke = C.lightGold; fg = C.cream; shadow = '#6e1018'; }
  if (b.style === 'ghost') { fill = '#241228'; stroke = C.gold; fg = C.lightGold; shadow = '#120816'; }
  if (b.style === 'reward') {
    ctx.fillStyle = 'rgba(245,197,66,.24)';
    roundRect(ctx, b.x - 4, b.y - 4, b.w + 8, b.h + 8, 11);
    ctx.fill();
  }
  ctx.fillStyle = shadow;
  roundRect(ctx, b.x, b.y + 5, b.w, b.h, 8);
  ctx.fill();
  var g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  if (b.style === 'gold') {
    g.addColorStop(0, C.lightGold);
    g.addColorStop(1, C.gold);
  } else if (b.style === 'reward') {
    g.addColorStop(0, '#ef5650');
    g.addColorStop(1, '#a81f24');
  } else {
    g.addColorStop(0, fill);
    g.addColorStop(1, fill);
  }
  ctx.fillStyle = g;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = b.style === 'reward' ? 2.5 : 2;
  roundRect(ctx, b.x, b.y, b.w, b.h, 8);
  ctx.fill();
  ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2,
    b.style === 'reward' ? 17 : (b.h > 52 ? 20 : (b.h > 46 ? 17 : 15)), fg, 'center', FONT, true);
  ctx.restore();
}

function drawHUD(ctx, data) {
  text(ctx, '分数', 14, 18, 10, C.gold, 'left');
  text(ctx, String(data.score), 14, 40, 18, C.lightGold, 'left', NUM_FONT, true);
  text(ctx, '不限时 · 闯关', 14, 60, 10, C.jade, 'left');

  text(ctx, app.config.name || '瑞羊迎福', W / 2, 18, 10, C.gold);
  text(ctx, data.lives > 0 ? new Array(data.lives + 1).join('♥') : '-', W / 2, 40, 16, '#ff6b7a');

  text(ctx, '最高', W - 14, 18, 10, C.gold, 'right');
  text(ctx, String(data.best), W - 14, 40, 18, C.gold, 'right', NUM_FONT, true);
  text(ctx, '最高第 ' + data.bestLevel + ' 关', W - 14, 60, 10, C.jade, 'right');

  // 关卡与过关进度条（取代原倒计时）
  var ratio = Math.max(0, Math.min(1, (data.levelProgress || 0) / Math.max(1, data.levelNeed || 1)));
  ctx.save();
  ctx.fillStyle = 'rgba(42,21,32,.86)';
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 1.5;
  roundRect(ctx, 140, 52, 200, 36, 12);
  ctx.fill();
  ctx.stroke();
  text(ctx, '第 ' + data.level + ' 关 · ' + (data.levelTitle || ''), W / 2, 63, 11, C.lightGold, 'center', FONT, true);
  ctx.fillStyle = 'rgba(255,248,236,.18)';
  roundRect(ctx, 152, 76, 132, 5, 2.5);
  ctx.fill();
  if (ratio > 0) {
    ctx.fillStyle = C.gold;
    roundRect(ctx, 152, 76, Math.max(4, 132 * ratio), 5, 2.5);
    ctx.fill();
  }
  text(ctx, (data.levelProgress || 0) + '/' + (data.levelNeed || 1), 332, 79, 9,
    C.lightGold, 'right', NUM_FONT, true);
  ctx.restore();
  drawWeaponBar(ctx, data.weapons);
}

/** 当前生效兵谱徽章条（重复拾取升阶、到期自动消失） */
function drawWeaponBar(ctx, weapons) {
  if (!weapons || !weapons.length) return;
  var x = 10, y = 94, right = 418;
  for (var i = 0; i < weapons.length; i++) {
    var w = weapons[i], label = w.ch + ' ' + w.name.slice(0, 2) + ' ' + w.lv + '阶';
    ctx.font = 'bold 10px ' + FONT;
    var bw = Math.ceil(ctx.measureText(label).width) + 12;
    if (x + bw > right) { x = 10; y += 22; }
    ctx.fillStyle = 'rgba(20,10,28,.84)';
    ctx.strokeStyle = w.color;
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, bw, 18, 4);
    ctx.fill();
    ctx.stroke();
    text(ctx, label, x + bw / 2, y + 9, 10, w.color, 'center', FONT, true);
    x += bw + 4;
  }
}

/** 开始界面兵谱图鉴：12 种兵谱与解锁关卡（加大字号与间距，清晰可读） */
function drawLegend(ctx) {
  var list = wp.WEAPONS, x0 = 48, y0 = 368, cw = 60, ch = 20, gap = 4;
  for (var i = 0; i < list.length; i++) {
    var w = list[i], col = i % 6, row = (i / 6) | 0;
    var x = x0 + col * (cw + gap), y = y0 + row * (ch + 4);
    ctx.fillStyle = 'rgba(11,10,31,.75)';
    ctx.strokeStyle = 'rgba(245,197,66,.45)';
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, cw, ch, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.ink;
    ctx.fillRect(x + 3, y + 4, 12, 12);
    ctx.strokeStyle = w.color;
    ctx.strokeRect(x + 3, y + 4, 12, 12);
    text(ctx, w.ch, x + 9, y + 10, 10, w.color, 'center', FONT, true);
    text(ctx, w.name.slice(0, 2), x + 18, y + 10, 10, '#fff8ec', 'left');
    text(ctx, String(w.unlock), x + cw - 4, y + 10, 9, C.lightGold, 'right', NUM_FONT, true);
  }
}

function drawPanel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(158,27,27,.42)';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 14);
  ctx.fill();
  var g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, 'rgba(158,27,27,.55)');
  g.addColorStop(1, 'rgba(28,18,51,.92)');
  ctx.fillStyle = g;
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** 本机成绩面板外框；面板内容由主域 rank.drawTo 绘制到 RANK_RECT 内 */
function drawRankFrame(ctx, localBest, available) {
  ctx.save();
  ctx.fillStyle = 'rgba(16,7,20,.88)';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 3;
  roundRect(ctx, RANK_RECT.x - 2, RANK_RECT.y - 2, RANK_RECT.w + 4, RANK_RECT.h + 4, 14);
  ctx.stroke();
  if (!available) {
    ctx.fillStyle = '#0b0a1f';
    roundRect(ctx, RANK_RECT.x, RANK_RECT.y, RANK_RECT.w, RANK_RECT.h, 12);
    ctx.fill();
    text(ctx, '✦ 本机福榜 ✦', W / 2, RANK_RECT.y + 48, 22, C.lightGold, 'center', FONT, true);
    text(ctx, '本地历史最高分：' + localBest, W / 2, RANK_RECT.y + 200, 16, C.lightGold, 'center', NUM_FONT, true);
  }
  ctx.restore();
}

function drawOverlay(ctx, state, opts) {
  ctx.save();
  ctx.fillStyle = 'rgba(16,7,20,.86)';
  ctx.fillRect(0, 0, W, H);
  var buttons = getButtons(state, opts);

  if (state === 'start') {
    drawPanel(ctx, 26, 32, 428, 592);
    text(ctx, '✦ 丁未羊年 · 国潮迎福 ✦', W / 2, 60, 13, C.lightGold, 'center', FONT, true);

    // 中央瑞羊主视觉：让画面有焦点，代替大段玩法文字
    ctx.save();
    var halo = ctx.createRadialGradient(240, 144, 12, 240, 144, 78);
    halo.addColorStop(0, 'rgba(245,197,66,.28)');
    halo.addColorStop(0.7, 'rgba(245,197,66,.08)');
    halo.addColorStop(1, 'rgba(245,197,66,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(240, 144, 78, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,197,66,.52)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(240, 144, 65, 0, Math.PI * 2);
    ctx.stroke();
    ctx.translate(240, 146);
    ctx.scale(2.95, 2.95);
    sprites.drawSheep(ctx, 0, 0, 0);
    ctx.restore();

    var gameName = app.config.name || '瑞羊迎福';
    text(ctx, gameName, W / 2, 254, gameName.length > 4 ? 36 : 46,
      C.lightGold, 'center', TITLE_FONT, true);
    text(ctx, '拖动走位 · 金针迎福', W / 2, 292, 15, '#fff4e0', 'center', FONT, true);

    ctx.fillStyle = 'rgba(11,10,31,.72)';
    ctx.strokeStyle = 'rgba(245,197,66,.55)';
    ctx.lineWidth = 1;
    roundRect(ctx, 152, 312, 176, 26, 13);
    ctx.fill();
    ctx.stroke();
    text(ctx, '12 种兵谱 · 不限时闯关', W / 2, 325, 13, C.lightGold, 'center', FONT, true);

    drawButton(ctx, buttons[0]);
    drawButton(ctx, buttons[1]);
    text(ctx, '最高 ' + opts.best + ' 分 · 第 ' + opts.bestLevel + ' 关', W / 2, 486, 14, C.lightGold);
    ctx.strokeStyle = 'rgba(245,197,66,.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(110, 504);
    ctx.lineTo(370, 504);
    ctx.stroke();
    text(ctx, '用户隐私保护指引 · 适龄提示 · 防沉迷', W / 2, 518, 12, C.lightGold, 'center', FONT, true);
    ctx.strokeStyle = 'rgba(245,197,66,.28)';
    ctx.beginPath();
    ctx.moveTo(74, 536);
    ctx.lineTo(406, 536);
    ctx.stroke();
  } else if (state === 'pause') {
    drawPanel(ctx, 54, 182, 372, 290);
    text(ctx, '暂停中', W / 2, 234, 30, C.lightGold, 'center', FONT, true);
    text(ctx, opts.pauseReason === 'hide' ? '已切到后台，游戏自动暂停' : '福袋暂歇，稍后再战',
      W / 2, 274, 12, C.muted);
    for (var j = 0; j < buttons.length; j++) drawButton(ctx, buttons[j]);
  } else if (state === 'over') {
    drawPanel(ctx, 44, 100, 392, 456);
    text(ctx, opts.overTitle, W / 2, 136, 28, C.lightGold, 'center', FONT, true);
    text(ctx, '最终分数', W / 2, 172, 12, C.muted);
    text(ctx, String(opts.finalScore), W / 2, 212, 40, C.lightGold, 'center', NUM_FONT, true);
    text(ctx, '到达第 ' + opts.finalLvl + ' 关   ·   通过 ' + Math.max(0, opts.finalLvl - 1) + ' 关',
      W / 2, 250, 13, C.cream);
    text(ctx, '最高分 ' + opts.finalBest + '   ·   最高第 ' + opts.bestLevel + ' 关',
      W / 2, 274, 12, C.muted);
    if (opts.newRecord) {
      text(ctx, '★ 刷新最高纪录 ★', W / 2, 294, 12, C.lightGold, 'center', FONT, true);
    }
    if (opts.doubled) {
      text(ctx, '★ 已看广告，分数翻倍 ★', W / 2, 312, 11, C.green, 'center', FONT, true);
    }
    for (var k = 0; k < buttons.length; k++) drawButton(ctx, buttons[k]);
  }
  ctx.restore();
}

/** 本地联调预览层按钮：仅用于未配置真实广告位时的流程验证 */
function getPreviewButtons() {
  return [
    { id: 'previewEnded', x: 96, y: 362, w: 288, h: 48, label: '模拟完整观看', style: 'gold' },
    { id: 'previewExit', x: 96, y: 422, w: 288, h: 44, label: '模拟中途退出', style: 'ghost' }
  ];
}

function drawPreviewOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,18,.94)';
  ctx.fillRect(0, 0, W, H);
  drawPanel(ctx, 44, 140, 392, 360);
  text(ctx, '调试预览 · 非正式广告', W / 2, 190, 20, C.lightGold, 'center', FONT, true);
  text(ctx, '当前尚未配置真实激励视频广告位 ID', W / 2, 232, 13, C.cream);
  text(ctx, '此界面仅用于联调按钮位置与奖励流程', W / 2, 258, 12, C.muted);
  text(ctx, '正式版不会显示，也不会调用广告接口', W / 2, 282, 12, C.muted);
  text(ctx, '选择模拟结果继续：', W / 2, 326, 12, C.jade, 'center', FONT, true);
  var bs = getPreviewButtons();
  for (var i = 0; i < bs.length; i++) drawButton(ctx, bs[i]);
  ctx.restore();
}

function drawBanner(ctx, txt, color, sub) {
  text(ctx, txt, W / 2, H * 0.40, 24, color || C.lightGold, 'center', FONT, true);
  if (sub) text(ctx, sub, W / 2, H * 0.40 + 30, 13, C.cream, 'center', FONT, true);
}

/** 开始界面右上角：CADPA 官方 8+ 适龄提示标识（最小边 58 >= 屏幕短边 1/10） */
function drawAgeBadge(ctx) {
  ageBadge.draw(ctx);
}

/** 开始界面底部合规区：48 字健康游戏忠告全文（14px 高对比）+ 防沉迷提示，全部位于金框内 */
function drawComplianceFooter(ctx) {
  ctx.save();
  text(ctx, '抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。',
    W / 2, 556, 14, '#fff8ec');
  text(ctx, '适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。',
    W / 2, 578, 14, '#fff8ec');
  text(ctx, '未成年人仅周五、周六、周日及法定节假日 20:00–21:00 可玩',
    W / 2, 604, 12, '#ffd98a');
  ctx.restore();
}

/** 合规说明弹层：适龄提示详情 / 隐私保护指引与防沉迷说明 */
function drawComplianceDialog(ctx, kind) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,18,.95)';
  ctx.fillRect(0, 0, W, H);
  drawPanel(ctx, 32, 62, 416, 532);
  var isAge = kind === 'age';
  text(ctx, isAge ? '适龄提示' : '用户隐私保护指引与防沉迷说明',
    W / 2, 106, 20, C.lightGold, 'center', FONT, true);

  if (isAge) {
    // 与开始界面完全一致的 CADPA 官方 8+ 标识（禁止使用简化绿块，避免标记不准确）
    ageBadge.draw(ctx, 195, 118, 86, 110);
    // 内容描述与监护提示逐字对齐 MP 后台适龄提示说明页，避免审核判为不一致
    var ageLines = [
      ['游戏类型：', '休闲游戏'],
      ['适用年龄：', '8 岁及以上'],
      ['监护提示：', '建议未成年人在家长监护下使用游戏产品'],
      ['内容描述：', '本游戏以国潮迎福星域为游戏主题。'],
      ['', '通过走位与兵谱搭配，锻炼手眼协调与反应能力，'],
      ['', '感受国潮迎福文化，倡导健康适度娱乐。'],
      ['防沉迷：', '仅周五、周六、周日及法定节假日'],
      ['', '20:00–21:00 可玩，实名与时长由微信管控'],
      ['功能说明：', '单机闯关、本机成绩存档、'],
      ['', '可选观看激励视频广告，无内购']
    ];
    for (var i = 0; i < ageLines.length; i++) {
      var ay = 246 + i * 21;
      if (ageLines[i][0]) text(ctx, ageLines[i][0], 52, ay, 12, C.lightGold, 'left', FONT, true);
      text(ctx, ageLines[i][1], 124, ay, 12, C.cream, 'left');
    }
    // 金色细分隔线 + 标题优先的层级：14px 标题、12px 正文，与说明区字号统一
    ctx.save();
    ctx.strokeStyle = 'rgba(255,224,138,.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(56, 452);
    ctx.lineTo(424, 452);
    ctx.stroke();
    ctx.restore();
    text(ctx, '《健康游戏忠告》', W / 2, 470, 14, C.lightGold, 'center', FONT, true);
    text(ctx, '抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。',
      W / 2, 492, 12, C.cream);
    text(ctx, '适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。',
      W / 2, 512, 12, C.cream);
  } else {
    var privLines = [
      ['收集信息：', '仅本机最高分、关卡进度'],
      ['', '与静音设置，不收集个人信息'],
      ['不收集：', '手机号、位置、通讯录等'],
      ['使用目的：', '单机成绩存档与游戏设置；'],
      ['', '防沉迷由微信平台统一管控'],
      ['第三方共享：', '仅在主动观看微信官方'],
      ['', '激励视频时由平台处理'],
      ['存储与权利：', '数据仅存本机，卸载即清除；'],
      ['', '不上传、不联网、不共享'],
      ['未成年人保护：', '适龄 8+，无内购充值，'],
      ['', '限周五/六/日及节假日 20:00–21:00']
    ];
    for (var j = 0; j < privLines.length; j++) {
      var py = 156 + j * 31;
      if (privLines[j][0]) text(ctx, privLines[j][0], 50, py, 11, C.lightGold, 'left', FONT, true);
      text(ctx, privLines[j][1], 132, py, 11, C.cream, 'left');
    }
    text(ctx, '完整条款以微信公众平台公示的隐私保护指引为准',
      W / 2, 508, 10, C.muted);
  }
  drawButton(ctx, getComplianceDialogButtons()[0]);
  ctx.restore();
}

module.exports = {
  RANK_RECT: RANK_RECT,
  getButtons: getButtons,
  hitTest: hitTest,
  drawButton: drawButton,
  drawHUD: drawHUD,
  drawRankFrame: drawRankFrame,
  drawOverlay: drawOverlay,
  drawPreviewOverlay: drawPreviewOverlay,
  getPreviewButtons: getPreviewButtons,
  getComplianceButtons: getComplianceButtons,
  getComplianceDialogButtons: getComplianceDialogButtons,
  drawAgeBadge: drawAgeBadge,
  drawComplianceFooter: drawComplianceFooter,
  drawComplianceDialog: drawComplianceDialog,
  drawBanner: drawBanner
};
