/**
 * js/game/rank.js — 好友排行榜主域入口
 * 微信：wx.setUserCloudStorage / 开放数据域内 wx.getFriendCloudStorage
 * 抖音：tt.setUserCloudStorage / 开放数据域内 tt.getCloudStorageByRelation
 * 主域只负责上报分数、设置 sharedCanvas 尺寸、转发绘制结果上屏；
 * 好友昵称与头像数据仅存在于隔离的开放数据域中。
 */
var platform = require('../platform/platform.js');
var config = require('../platform/config.js');

var RANK_W = 400;
var RANK_H = 440;
var sys = platform.getSystemInfo();
var DPR = Math.min(3, Math.max(1, sys.pixelRatio || sys.devicePixelRatio || 1));

var openCtx = null;
var shared = null;
var visible = false;
var localBest = 0;

function init(best) {
  localBest = best || 0;
  try {
    openCtx = platform.getOpenDataContext();
    if (openCtx && openCtx.canvas) shared = openCtx.canvas;
  } catch (e) {
    openCtx = null;
    shared = null;
  }
}

function uploadScore(score) {
  var value = String(Math.max(0, Math.floor(score)));
  platform.setUserCloudStorage({
    KVDataList: [{ key: config.rankKey, value: value }],
    success: function () {},
    fail: function (err) {
      console.warn('[rank] upload score failed:', err && err.errMsg ? err.errMsg : err);
    }
  });
  if (score > localBest) localBest = score;
}

function open() {
  visible = true;
  if (!openCtx || !shared) return;
  // sharedCanvas 宽高只能在主域设置；按设备像素比放大，榜单文字与游戏主界面同样高清
  shared.width = Math.round(RANK_W * DPR);
  shared.height = Math.round(RANK_H * DPR);
  openCtx.postMessage({
    type: 'showRank',
    key: config.rankKey,
    width: RANK_W,
    height: RANK_H,
    dpr: DPR
  });
}

function close() {
  visible = false;
  if (openCtx) openCtx.postMessage({ type: 'hideRank' });
}

function isVisible() { return visible; }
function isAvailable() { return !!(openCtx && shared); }
function getLocalBest() { return localBest; }
function getSize() { return [RANK_W, RANK_H]; }

/** 在开放数据域渲染完成后，将 sharedCanvas 绘制到主屏 Canvas 的指定位置 */
function drawTo(ctx, x, y) {
  if (!visible || !shared) return;
  try {
    ctx.drawImage(shared, Math.round(x), Math.round(y), RANK_W, RANK_H);
  } catch (e) {
    console.warn('[rank] draw sharedCanvas failed:', e && e.message ? e.message : e);
  }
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
