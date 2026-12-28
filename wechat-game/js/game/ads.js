/**
 * js/game/ads.js — 激励视频 / 插屏广告接入（微信 / 抖音共用）
 * 合规约束：仅用户主动点击触发；只有 onClose 回调 res.isEnded === true 才发放激励奖励；
 * 广告位未配置或加载失败时按钮自动隐藏，不弹广告、不误发奖励。
 */
var platform = require('../platform/platform.js');
var config = require('../platform/config.js');

var cfg = config.ads;
var handlers = { onPause: function () {}, onResume: function () {} };

var rewardAd = null;
var rewardReady = false;
var rewardShowing = false;
var pendingReward = null;

var interstitialShowing = false;
var lastInterstitialAt = 0;
var interstitialCount = 0;

function init(lifecycleHandlers) {
  if (lifecycleHandlers) handlers = lifecycleHandlers;
  setupRewardAd();
}

function setupRewardAd() {
  if (!cfg.rewardUnitId) return;
  rewardAd = platform.createRewardedVideoAd(cfg.rewardUnitId);
  if (!rewardAd) return;
  if (typeof rewardAd.onLoad === 'function') {
    rewardAd.onLoad(function () { rewardReady = true; });
  }
  if (typeof rewardAd.onError === 'function') {
    rewardAd.onError(function (err) {
      rewardReady = false;
      console.warn('[ads] reward error:', err && err.errMsg ? err.errMsg : err);
    });
  }
  if (typeof rewardAd.onClose === 'function') {
    rewardAd.onClose(function (res) {
      var ended = !!(res && res.isEnded);
      rewardShowing = false;
      var rewardFn = pendingReward;
      pendingReward = null;
      if (ended && typeof rewardFn === 'function') {
        try { rewardFn(); } catch (e) { console.error('[ads] reward callback error:', e); }
      }
      handlers.onResume();
    });
  }
  // 两端首次创建都不会自动加载，必须显式 load()
  if (typeof rewardAd.load === 'function') {
    try {
      var p = rewardAd.load();
      if (p && typeof p.catch === 'function') p.catch(function (err) {
        rewardReady = false;
        console.warn('[ads] reward load failed:', err && err.errMsg ? err.errMsg : err);
      });
    } catch (e) { rewardReady = false; }
  }
}

function canShowReward() {
  return !rewardShowing && !!rewardAd && rewardReady;
}

/** 用户主动点击后调用；onComplete 仅在完整观看后执行 */
function showReward(onComplete) {
  if (!canShowReward()) return false;
  rewardShowing = true;
  pendingReward = typeof onComplete === 'function' ? onComplete : null;
  handlers.onPause();
  var p;
  try { p = rewardAd.show(); } catch (e) { p = Promise.reject(e); }
  if (!p || typeof p.catch !== 'function') return true;
  p.catch(function () {
    if (typeof rewardAd.load !== 'function') {
      rewardShowing = false;
      pendingReward = null;
      handlers.onResume();
      return;
    }
    return rewardAd.load().then(function () { return rewardAd.show(); }).catch(function (err) {
      rewardShowing = false;
      pendingReward = null;
      handlers.onResume();
      console.warn('[ads] reward show failed:', err && err.errMsg ? err.errMsg : err);
    });
  });
  return true;
}

function canShowInterstitial() {
  if (!cfg.interstitialUnitId || interstitialShowing) return false;
  if (interstitialCount >= (cfg.interstitialMaxPerSession || 1)) return false;
  return Date.now() - lastInterstitialAt >= (cfg.interstitialMinIntervalMs || 30000);
}

/**
 * 仅允许在结算页等非对局中调用。
 * 微信与抖音的插屏实例均在展示一次后失效，因此统一「每次新建实例 → load → show」，
 * 避开两端实例复用行为差异。
 */
function showInterstitial() {
  if (!canShowInterstitial()) return false;
  var ad = platform.createInterstitialAd(cfg.interstitialUnitId);
  if (!ad || typeof ad.load !== 'function' || typeof ad.show !== 'function') return false;
  interstitialShowing = true;
  lastInterstitialAt = Date.now();
  interstitialCount++;
  handlers.onPause();
  var done = false;
  function finish() {
    if (done) return;
    done = true;
    interstitialShowing = false;
    handlers.onResume();
  }
  if (typeof ad.onClose === 'function') {
    ad.onClose(function () {
      finish();
      if (typeof ad.destroy === 'function') { try { ad.destroy(); } catch (e) {} }
    });
  }
  if (typeof ad.onError === 'function') {
    ad.onError(function (err) {
      finish();
      console.warn('[ads] interstitial error:', err && err.errMsg ? err.errMsg : err);
    });
  }
  var p;
  try { p = ad.load(); } catch (e) { p = Promise.reject(e); }
  if (!p || typeof p.then !== 'function') { finish(); return false; }
  p.then(function () { return ad.show(); }).catch(function (err) {
    finish();
    console.warn('[ads] interstitial show failed:', err && err.errMsg ? err.errMsg : err);
  });
  return true;
}

function isShowing() { return rewardShowing || interstitialShowing; }

module.exports = {
  init: init,
  canShowReward: canShowReward,
  showReward: showReward,
  canShowInterstitial: canShowInterstitial,
  showInterstitial: showInterstitial,
  isShowing: isShowing
};
