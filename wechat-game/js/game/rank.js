/**
 * js/game/rank.js — 单机版本机成绩面板
 * 仅展示本机历史最高分，不使用云端托管、开放数据域或微信好友关系数据。
 */
var core = require('../core/config.js');
var C = core.C;
var FONT = core.FONT;
var NUM_FONT = core.NUM_FONT;

var RANK_W = 400;
var RANK_H = 440;
var visible = false;
var localBest = 0;

function init(best) {
  localBest = best || 0;
}

function uploadScore(score) {
  if (score > localBest) localBest = score;
}

function open() {
  visible = true;
}

function close() {
  visible = false;
}

function isVisible() { return visible; }
function isAvailable() { return true; }
function getLocalBest() { return localBest; }
function getSize() { return [RANK_W, RANK_H]; }

/** 绘制本机成绩卡片，完全由主域 Canvas 完成 */
function drawTo(ctx, x, y) {
  if (!visible) return;
  ctx.save();
  ctx.fillStyle = '#0b0a1f';
  ctx.fillRect(x, y, RANK_W, RANK_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px ' + FONT;
  ctx.fillStyle = C.lightGold;
  ctx.fillText('✦ 本机福榜 ✦', x + RANK_W / 2, y + 62);
  ctx.font = '13px ' + FONT;
  ctx.fillStyle = C.muted;
  ctx.fillText('成绩仅保存在本机，不联网、不上传', x + RANK_W / 2, y + 104);

  ctx.fillStyle = 'rgba(245,197,66,.10)';
  ctx.strokeStyle = 'rgba(245,197,66,.55)';
  ctx.lineWidth = 1.5;
  ctx.fillRect(x + 48, y + 148, RANK_W - 96, 126);
  ctx.strokeRect(x + 48, y + 148, RANK_W - 96, 126);

  ctx.font = '13px ' + FONT;
  ctx.fillStyle = C.lightGold;
  ctx.fillText('历史最高分', x + RANK_W / 2, y + 178);
  ctx.font = 'bold 48px ' + NUM_FONT;
  ctx.fillStyle = '#fff4e0';
  ctx.fillText(String(Math.floor(localBest)), x + RANK_W / 2, y + 228);

  ctx.font = '12px ' + FONT;
  ctx.fillStyle = C.cream;
  ctx.fillText('拖动走位，以金针点化福袋、迎取福珠', x + RANK_W / 2, y + 322);
  ctx.fillStyle = C.muted;
  ctx.fillText('不断精进兵谱，刷新自己的最佳纪录', x + RANK_W / 2, y + 356);
  ctx.restore();
}

module.exports = {
  init: init,
  uploadScore: uploadScore,
  open: open,
  close: close,
  isVisible: isVisible,
  isAvailable: isAvailable,
  getLocalBest: getLocalBest,
  getSize: getSize,
  drawTo: drawTo
};
