/**
 * js/platform/platform.js — 统一平台适配层（wx / tt 双端分发）
 * 业务代码只调用本层接口，禁止直接写 wx. / tt.；
 * 所有能力均提供缺失降级，保证开发工具和低版本基础库不崩溃。
 */
var app = require('../../app.js');

var api = null;
var name = 'unknown';
if (typeof wx !== 'undefined' && wx) { api = wx; name = 'wechat'; }
else if (typeof tt !== 'undefined' && tt) { api = tt; name = 'douyin'; }

function getName() { return name; }
function getApi() { return api; }

function getSystemInfo() {
  var fallback = {
    windowWidth: 375, windowHeight: 667, pixelRatio: 1,
    screenWidth: 375, screenHeight: 667, safeArea: null, SDKVersion: '2.19.0'
  };
  if (!api) return fallback;
  // 优先使用官方推荐的 wx.getWindowInfo，低版本回退 getSystemInfoSync
  try {
    if (api.getWindowInfo) {
      var win = api.getWindowInfo();
      if (win && win.windowWidth && win.windowHeight) return win;
    }
  } catch (e) {
    console.warn('[platform] getWindowInfo failed:', e && e.message ? e.message : e);
  }
  try {
    var info = api.getSystemInfoSync ? api.getSystemInfoSync() : null;
    if (info && info.windowWidth && info.windowHeight) return info;
  } catch (e) {
    console.warn('[platform] getSystemInfoSync failed:', e && e.message ? e.message : e);
  }
  return fallback;
}

function createCanvas() {
  if (api && typeof api.createCanvas === 'function') {
    try { return api.createCanvas(); } catch (e) { console.warn('[platform] createCanvas failed'); }
  }
  return null;
}

function createImage() {
  if (api && typeof api.createImage === 'function') {
    try { return api.createImage(); } catch (e) { console.warn('[platform] createImage failed'); }
  }
  return null;
}

function createAudioContext() {
  var fn = api && (api.createWebAudioContext || (api.getAudioContext && name === 'douyin'));
  if (typeof fn !== 'function') return null;
  try { return fn.call(api); } catch (e) {
    console.warn('[platform] createAudioContext failed:', e && e.message ? e.message : e);
    return null;
  }
}

function invoke(method, arg) {
  if (!api || typeof api[method] !== 'function') return false;
  try {
    api[method](arg);
    return true;
  } catch (e) {
    console.warn('[platform] ' + method + ' failed:', e && e.message ? e.message : e);
    return false;
  }
}

function register(method, handler) {
  if (!api || typeof api[method] !== 'function' || typeof handler !== 'function') return false;
  try { api[method](handler); return true; } catch (e) { return false; }
}

function onTouchStart(fn) { return register('onTouchStart', fn); }
function onTouchMove(fn) { return register('onTouchMove', fn); }
function onTouchEnd(fn) { return register('onTouchEnd', fn); }
function onTouchCancel(fn) { return register('onTouchCancel', fn); }
function offTouchStart(fn) { return register('offTouchStart', fn); }
function offTouchMove(fn) { return register('offTouchMove', fn); }
function offTouchEnd(fn) { return register('offTouchEnd', fn); }
function offTouchCancel(fn) { return register('offTouchCancel', fn); }

function onShow() { return register('onShow', app.onShow); }
function onHide() { return register('onHide', app.onHide); }
function onAudioInterruptionBegin() { return register('onAudioInterruptionBegin', app.onAudioInterruptionBegin); }
function onAudioInterruptionEnd() { return register('onAudioInterruptionEnd', app.onAudioInterruptionEnd); }
function onError() { return register('onError', app.onError); }
function onUnhandledRejection() { return register('onUnhandledRejection', app.onUnhandledRejection); }

function registerAppLifecycle() {
  onShow(); onHide(); onAudioInterruptionBegin(); onAudioInterruptionEnd();
  onError(); onUnhandledRejection();
}

function getStorage(key) {
  if (!api || typeof api.getStorageSync !== 'function') return null;
  try { return api.getStorageSync(key); } catch (e) { return null; }
}

function setStorage(key, value) {
  if (!api || typeof api.setStorageSync !== 'function') return false;
  try { api.setStorageSync(key, value); return true; } catch (e) { return false; }
}

function onFrame(callback) {
  if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(callback);
  return setTimeout(function () { callback(Date.now()); }, 16);
}

function cancelFrame(id) {
  if (id == null) return;
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id);
  else clearTimeout(id);
}

function getLaunchOptions() {
  if (!api || typeof api.getLaunchOptionsSync !== 'function') return null;
  try { return api.getLaunchOptionsSync(); } catch (e) { return null; }
}

/** 运行环境版本：develop（开发版）/ trial（体验版）/ release（正式版） */
function getEnvVersion() {
  if (api && typeof api.getAccountInfoSync === 'function') {
    try {
      var info = api.getAccountInfoSync();
      if (info && info.miniProgram && info.miniProgram.envVersion) {
        return info.miniProgram.envVersion;
      }
    } catch (e) {}
  }
  return 'develop';
}

function vibrateLight() {
  if (api && typeof api.vibrateShort === 'function') {
    try { api.vibrateShort({ type: 'light', fail: function () {} }); } catch (e) {}
  }
}

/** 登录：微信 wx.login 与抖音 tt.login 返回结构一致（code） */
function login(options) {
  if (!api || typeof api.login !== 'function') {
    if (options && options.fail) options.fail({ errMsg: 'login:not supported' });
    return;
  }
  try { api.login(options || {}); } catch (e) {
    if (options && options.fail) options.fail({ errMsg: e && e.message ? e.message : 'login:fail' });
  }
}

/** 分享：wx.shareAppMessage / tt.shareAppMessage 参数对齐 */
function share(options) {
  return invoke('shareAppMessage', options || {});
}

/**
 * 注册被动转发卡片：标题与 app.json 中的正式游戏名称保持一致，
 * 不使用带副标题的自定义文案，避免与微信后台注册名称不一致。
 */
function registerShare(title) {
  if (!api || typeof api.onShareAppMessage !== 'function') return false;
  var payload = { title: typeof title === 'string' && title ? title : (app.config && app.config.name) || '' };
  try {
    api.onShareAppMessage(function () { return payload; });
    if (typeof api.showShareMenu === 'function') {
      try { api.showShareMenu({ withShareTicket: false }); } catch (e) {}
    }
    return true;
  } catch (e) {
    console.warn('[platform] registerShare failed:', e && e.message ? e.message : e);
    return false;
  }
}

/** 用户托管数据（排行榜数据源）：两端均为 KVDataList */
function setUserCloudStorage(options) {
  return invoke('setUserCloudStorage', options || {});
}

/** 开放数据域：两端均为 getOpenDataContext / postMessage / canvas */
function getOpenDataContext(options) {
  if (!api || typeof api.getOpenDataContext !== 'function') return null;
  try { return api.getOpenDataContext(options); } catch (e) { return null; }
}

/**
 * 激励视频广告：微信 wx.createRewardedVideoAd / 抖音 tt.createRewardedVideoAd 均为全局单例。
 * 仅接受 adunit- 开头的合法广告位 ID，避免无效占位串触发平台异常。
 * 微信基础库 3.7.7+ 关闭 1004 兜底分享页，保证「无广告填充即隐藏按钮」且不出现分享诱导。
 */
function createRewardedVideoAd(adUnitId) {
  if (!api || typeof api.createRewardedVideoAd !== 'function') return null;
  if (typeof adUnitId !== 'string' || adUnitId.indexOf('adunit-') !== 0) return null;
  try {
    var opts = { adUnitId: adUnitId };
    if (name === 'wechat') opts.disableFallbackSharePage = true;
    return api.createRewardedVideoAd(opts);
  } catch (e) {
    console.warn('[platform] createRewardedVideoAd failed:', e && e.message ? e.message : e);
    return null;
  }
}

function getUpdateManager() {
  if (!api || typeof api.getUpdateManager !== 'function') return null;
  try { return api.getUpdateManager(); } catch (e) { return null; }
}

function reportAnalytics(event, data) {
  var fn = api && (api.reportAnalytics || api.analytics && api.analytics.reportEvent);
  if (typeof fn !== 'function') return false;
  try {
    if (api.reportAnalytics) api.reportAnalytics(event, data || {});
    else api.analytics.reportEvent({ eventName: event, params: data || {} });
    return true;
  } catch (e) { return false; }
}

/** 隐私合规预检：微信 requirePrivacyAuthorize / 抖音 getPrivacyAuthorize 差异封装 */
function checkPrivacy(onPass, onFail) {
  var fn = api && (api.requirePrivacyAuthorize || api.getPrivacyAuthorize);
  if (typeof fn !== 'function') { if (onPass) onPass(); return false; }
  try {
    fn.call(api, {
      success: function () { if (onPass) onPass(); },
      fail: function (res) { if (onFail) onFail(res); }
    });
    return true;
  } catch (e) { if (onPass) onPass(); return false; }
}

module.exports = {
  name: getName,
  getApi: getApi,
  getSystemInfo: getSystemInfo,
  createCanvas: createCanvas,
  createImage: createImage,
  createAudioContext: createAudioContext,
  onTouchStart: onTouchStart,
  onTouchMove: onTouchMove,
  onTouchEnd: onTouchEnd,
  onTouchCancel: onTouchCancel,
  offTouchStart: offTouchStart,
  offTouchMove: offTouchMove,
  offTouchEnd: offTouchEnd,
  offTouchCancel: offTouchCancel,
  onShow: onShow,
  onHide: onHide,
  onAudioInterruptionBegin: onAudioInterruptionBegin,
  onAudioInterruptionEnd: onAudioInterruptionEnd,
  onError: onError,
  onUnhandledRejection: onUnhandledRejection,
  registerAppLifecycle: registerAppLifecycle,
  getStorage: getStorage,
  setStorage: setStorage,
  onFrame: onFrame,
  cancelFrame: cancelFrame,
  getLaunchOptions: getLaunchOptions,
  getEnvVersion: getEnvVersion,
  vibrateLight: vibrateLight,
  login: login,
  share: share,
  registerShare: registerShare,
  setUserCloudStorage: setUserCloudStorage,
  getOpenDataContext: getOpenDataContext,
  createRewardedVideoAd: createRewardedVideoAd,
  getUpdateManager: getUpdateManager,
  reportAnalytics: reportAnalytics,
  checkPrivacy: checkPrivacy
};
