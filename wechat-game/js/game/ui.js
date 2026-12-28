/**
 * js/game/ui.js — Canvas 版 HUD / 倒计时 / 开始 / 暂停 / 结束界面与按钮命中检测
 * 微信小游戏无 DOM，所有界面均在 Canvas 内绘制。
 */
var cfg = require('../core/config.js');
var C = cfg.C;
var FONT = cfg.FONT;
var NUM_FONT = cfg.NUM_FONT;
var W = cfg.W, H = cfg.H;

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

function getButtons(state, muted) {
  if (state === 'start') {
    return [{ id: 'start', x: 120, y: 444, w: 240, h: 54, label: '开始寻福', style: 'gold' }];
  }
  if (state === 'pause') {
    return [
      { id: 'resume', x: 130, y: 306, w: 220, h: 48, label: '继续游戏', style: 'gold' },
      { id: 'restart', x: 140, y: 366, w: 200, h: 42, label: '重新开始', style: 'red' },
      { id: 'exit', x: 160, y: 418, w: 160, h: 40, label: '返回主界面', style: 'ghost' }
    ];
  }
  if (state === 'over') {
    return [
      { id: 'restart', x: 120, y: 396, w: 240, h: 52, label: '重新开始', style: 'gold' },
      { id: 'exit', x: 150, y: 460, w: 180, h: 42, label: '返回主界面', style: 'ghost' }
    ];
  }
  // play 状态：右上角暂停 / 静音
  return [
    { id: 'pause', x: 430, y: 100, w: 36, h: 36, label: 'II', style: 'icon' },
    { id: 'mute', x: 430, y: 144, w: 36, h: 36, label: muted ? '×' : '♪', style: 'icon' }
  ];
}

function hitTest(x, y, buttons) {
  for (var i = 0; i < buttons.length; i++) {
    var b = buttons[i];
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
  var fill = C.gold, stroke = '#fff2c2', fg = C.ink, shadow = C.deepRed;
  if (b.style === 'red') { fill = C.red; stroke = C.lightGold; fg = C.cream; shadow = '#6e1018'; }
  if (b.style === 'ghost') { fill = '#241228'; stroke = C.gold; fg = C.lightGold; shadow = '#120816'; }
  ctx.fillStyle = shadow;
  roundRect(ctx, b.x, b.y + 5, b.w, b.h, 8);
  ctx.fill();
  var g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  if (b.style === 'gold') {
    g.addColorStop(0, C.lightGold);
    g.addColorStop(1, C.gold);
  } else {
    g.addColorStop(0, fill);
    g.addColorStop(1, fill);
  }
  ctx.fillStyle = g;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  roundRect(ctx, b.x, b.y, b.w, b.h, 8);
  ctx.fill();
  ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, b.h > 46 ? 17 : 14, fg, 'center', FONT, true);
  ctx.restore();
}

function drawHUD(ctx, data) {
  text(ctx, '分数', 14, 18, 10, C.gold, 'left');
  text(ctx, String(data.score), 14, 40, 18, C.lightGold, 'left', NUM_FONT, true);
  text(ctx, '第 ' + data.level + ' 波', 14, 60, 10, C.jade, 'left');

  text(ctx, '瑞羊', W / 2, 18, 10, C.gold);
  text(ctx, data.lives > 0 ? new Array(data.lives + 1).join('♥') : '-', W / 2, 40, 16, '#ff6b7a');

  text(ctx, '最高', W - 14, 18, 10, C.gold, 'right');
  text(ctx, String(data.best), W - 14, 40, 18, C.gold, 'right', NUM_FONT, true);

  var urgent = data.timeLeft <= 10 && data.state === 'play';
  ctx.save();
  ctx.fillStyle = urgent ? 'rgba(130,18,28,.88)' : 'rgba(42,21,32,.82)';
  ctx.strokeStyle = urgent ? '#ff6b7a' : C.gold;
  ctx.lineWidth = 1.5;
  roundRect(ctx, 154, 54, 172, 32, 16);
  ctx.fill();
  ctx.stroke();
  text(ctx, '剩余时间', 198, 70, 11, urgent ? '#fff' : C.lightGold);
  text(ctx, data.timeLeft.toFixed(1) + 's', 278, 70, 18,
    urgent ? '#fff' : C.lightGold, 'center', NUM_FONT, true);
  ctx.restore();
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

function drawOverlay(ctx, state, data) {
  ctx.save();
  ctx.fillStyle = 'rgba(16,7,20,.86)';
  ctx.fillRect(0, 0, W, H);
  var buttons = getButtons(state, data.muted);

  if (state === 'start') {
    drawPanel(ctx, 34, 58, 412, 524);
    text(ctx, '✦ 2027 丁未羊年 · 国潮限时挑战 ✦', W / 2, 96, 11, C.gold);
    text(ctx, '瑞羊', W / 2 - 3, 146, 42, C.lightGold, 'center', FONT, true);
    text(ctx, '迎福', W / 2 - 3, 196, 42, C.lightGold, 'center', FONT, true);
    text(ctx, '吉羊踏云，福袋天降 —— 30 秒接福纳祥', W / 2, 228, 12, C.muted);

    ctx.fillStyle = 'rgba(11,10,31,.68)';
    ctx.strokeStyle = 'rgba(245,197,66,.5)';
    ctx.lineWidth = 1;
    roundRect(ctx, 58, 250, 364, 168, 8);
    ctx.fill();
    ctx.stroke();
    var lines = [
      ['■ 移动：', '左右滑动屏幕 / 拖动瑞羊'],
      ['■ 发射：', '轻点 / 按住屏幕发射金针'],
      ['■ 目标：', '击破下落的红色福袋，越落越快'],
      ['■ 道具：', '接住「连 / 三 / 盾」金符增益'],
      ['■ 规则：', '30 秒倒计时或失去 3 颗心结束']
    ];
    for (var i = 0; i < lines.length; i++) {
      var ly = 272 + i * 30;
      text(ctx, lines[i][0], 72, ly, 12, C.lightGold, 'left', FONT, true);
      text(ctx, lines[i][1], 138, ly, 12, C.cream, 'left');
    }

    text(ctx, '连 连发    三 三向    盾 护盾', W / 2, 436, 11, C.muted);
    drawButton(ctx, buttons[0]);
    text(ctx, '历史最高分：' + data.best, W / 2, 528, 12, C.lightGold);
    text(ctx, '轻点屏幕开始 · 拖动移动 · 点击发射', W / 2, 556, 10, C.muted);
  } else if (state === 'pause') {
    drawPanel(ctx, 54, 182, 372, 290);
    text(ctx, '暂停中', W / 2, 234, 30, C.lightGold, 'center', FONT, true);
    text(ctx, data.pauseReason === 'hide' ? '已切到后台，游戏自动暂停' : '福袋暂歇，稍后再战',
      W / 2, 274, 12, C.muted);
    for (var j = 0; j < buttons.length; j++) drawButton(ctx, buttons[j]);
  } else if (state === 'over') {
    drawPanel(ctx, 44, 132, 392, 392);
    text(ctx, data.overTitle, W / 2, 182, 28, C.lightGold, 'center', FONT, true);
    text(ctx, '最终分数', W / 2, 230, 12, C.muted);
    text(ctx, String(data.finalScore), W / 2, 278, 44, C.lightGold, 'center', NUM_FONT, true);
    text(ctx, '波次  ' + data.finalLvl + '       最高分  ' + data.finalBest,
      W / 2, 336, 14, C.cream);
    if (data.newRecord) {
      text(ctx, '★ 刷新最高纪录 ★', W / 2, 370, 12, C.lightGold, 'center', FONT, true);
    }
    for (var k = 0; k < buttons.length; k++) drawButton(ctx, buttons[k]);
  }
  ctx.restore();
}

function drawBanner(ctx, txt, color) {
  text(ctx, txt, W / 2, H * 0.42, 24, color || C.lightGold, 'center', FONT, true);
}

module.exports = {
  getButtons: getButtons,
  hitTest: hitTest,
  drawButton: drawButton,
  drawHUD: drawHUD,
  drawOverlay: drawOverlay,
  drawBanner: drawBanner
};
