/**
 * js/game/ads.js — 微信官方激励视频广告（wx.createRewardedVideoAd）
 *
 * 合规约束：
 * 1. 仅「看广告复活」「看广告得双倍分数」两个用户主动点击入口，绝不自动弹窗；
 * 2. 仅 onClose 且 res.isEnded === true（基础库 <2.1.0 时 res === undefined）才下发奖励；
 * 3. 广告位未配置、加载失败、无填充时按钮自动隐藏，不影响正常游戏流程；
 * 4. 切后台暂停游戏与广告，切回前台由原生广告恢复，广告关闭后统一恢复游戏。
 */
var platform = require('../platform/platform.js');
var config = require('../platform/config.js');

var UNIT_ID = config.ads.rewardUnitId;
var HAS_UNIT_ID = typeof UNIT_ID === 'string' && UNIT_ID.indexOf('adunit-') === 0;
// 本地联调预览：仅在开启开关、未配置真实广告位、且非正式版时生效
var PREVIEW = !!(config.ads && config.ads.debugPreview) && !HAS_UNIT_ID
  && platform.getEnvVersion() !== 'release';
var rewardAd = null;
var rewardReady = false;
var showing = false;
var hidden = false;
var pendingReward = null;
var handlers = { onPause: function () {}, onResume: function () {} };

function asPromise(fn) {
  try {
    var p = fn();
    if (p && typeof p.then === 'function') return p;
  } catch (e) {
    return Promise.reject(e);
  }
  return Promise.resolve(false);
}

function errText(err) {
  return err && err.errMsg ? err.errMsg : String(err);
}

/** 主动拉取/刷新广告填充状态；onLoad 回调与 Promise resolve 双路径同步状态 */
function reload() {
  rewardReady = false;
  if (!rewardAd || typeof rewardAd.load !== 'function') return Promise.resolve(false);
  return asPromise(function () { return rewardAd.load(); }).then(function () {
    rewardReady = true;
    return true;
  }).catch(function (err) {
    rewardReady = false;
    console.warn('[ads] reward load failed:', errText(err));
    return false;
  });
}

function init(lifecycleHandlers) {
  if (lifecycleHandlers) handlers = lifecycleHandlers;
  if (!HAS_UNIT_ID) return;
  rewardAd = platform.createRewardedVideoAd(UNIT_ID);
  if (!rewardAd) return;

  if (typeof rewardAd.onLoad === 'function') {
    rewardAd.onLoad(function (res) {
      // 1004 兜底分享页不是广告填充，不显示广告按钮
      if (res && res.useFallbackSharePage) { rewardReady = false; return; }
      rewardReady = true;
    });
  }
  if (typeof rewardAd.onError === 'function') {
    rewardAd.onError(function (err) {
      rewardReady = false;
      console.warn('[ads] reward error:', errText(err));
    });
  }
  if (typeof rewardAd.onClose === 'function') {
    rewardAd.onClose(function (res) {
      // 基础库 >=2.1.0：res.isEnded === true 才算完整观看；<2.1.0：res 为 undefined 视为看完
      var ended = res === undefined || !!(res && res.isEnded);
      showing = false;
      var rewardFn = pendingReward;
      pendingReward = null;
      if (ended && typeof rewardFn === 'function') {
        try { rewardFn(); } catch (e) { console.error('[ads] reward callback error:', e); }
      }
      // 关闭后微信会自动拉取下一条，这里显式刷新填充状态，确保按钮与真实库存一致
      reload();
      if (!hidden) handlers.onResume();
    });
  }
  // 微信创建后自动拉取一次，抖音需显式 load；自动拉取成功时 load() 直接 resolve
  reload();
}

function isPreviewMode() { return PREVIEW; }

/** 按钮是否展示的唯一依据：真实广告有填充，或处于允许的本地联调预览模式 */
function canShowReward() {
  return !showing && ((!!rewardAd && rewardReady) || PREVIEW);
}

/** 仅由用户点击按钮调用；onComplete 仅在完整观看后执行 */
function showReward(onComplete) {
  if (!canShowReward()) return false;
  showing = true;
  pendingReward = typeof onComplete === 'function' ? onComplete : null;
  handlers.onPause();
  if (PREVIEW) return true;
  asPromise(function () { return rewardAd.show(); }).catch(function (err) {
    console.warn('[ads] reward show failed, retry after load:', errText(err));
    return reload().then(function () {
      if (!rewardReady) throw new Error('reward no fill');
      return rewardAd.show();
    }).catch(function (e) {
      rewardReady = false;
      showing = false;
      pendingReward = null;
      if (!hidden) handlers.onResume();
      console.warn('[ads] reward show failed:', errText(e));
    });
  });
  return true;
}

/** 本地预览层选择结果：ended=true 等同完整观看，false 等同中途退出 */
function resolvePreview(ended) {
  if (!PREVIEW || !showing) return;
  showing = false;
  var rewardFn = pendingReward;
  pendingReward = null;
  if (ended && typeof rewardFn === 'function') {
    try { rewardFn(); } catch (e) { console.error('[ads] preview reward error:', e); }
  }
  if (!hidden) handlers.onResume();
}

/** 切后台：广告展示中则维持暂停状态，原生广告由系统暂停 */
function onBackground() {
  hidden = true;
  if (showing) handlers.onPause();
}

/** 切回前台：清除后台标记，返回广告是否仍在展示（是则维持暂停，等 onClose 后恢复） */
function onForeground() {
  hidden = false;
  return showing;
}

function isShowing() { return showing; }

module.exports = {
  init: init,
  canShowReward: canShowReward,
  showReward: showReward,
  isShowing: isShowing,
  isPreviewMode: isPreviewMode,
  resolvePreview: resolvePreview,
  onBackground: onBackground,
  onForeground: onForeground
};
