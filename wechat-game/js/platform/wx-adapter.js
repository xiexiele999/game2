/**
 * js/platform/wx-adapter.js — 微信小游戏平台适配层
 * 业务模块只调用本层接口，禁止直接访问 wx 全局对象；
 * 所有能力均提供缺失降级，保证低版本基础库或工具环境不崩溃。
 */
var app = require('../../app.js');
var wxApi = (typeof wx !== 'undefined' && wx) ? wx : null;

function getSystemInfo() {
  var fallback = {
    windowWidth: 375,
    windowHeight: 667,
    pixelRatio: 1,
    screenWidth: 375,
    screenHeight: 667,
    safeArea: null,
    SDKVersion: '2.19.0'
  };
  if (!wxApi) return fallback;
  try {
    var info = wxApi.getSystemInfoSync ? wxApi.getSystemInfoSync() : null;
    if (info && info.windowWidth && info.windowHeight) return info;
  } catch (e) {
    console.warn('[adapter] getSystemInfoSync failed:', e && e.message ? e.message : e);
  }
  try {
    if (wxApi.getWindowInfo) {
      var win = wxApi.getWindowInfo();
      if (win && win.windowWidth && win.windowHeight) return win;
    }
  } catch (e) {
    console.warn('[adapter] getWindowInfo failed:', e && e.message ? e.message : e);
  }
  return fallback;
}

function createCanvas() {
  if (wxApi && typeof wxApi.createCanvas === 'function') {
    return wxApi.createCanvas();
  }
  return null;
}

function invokeTouch(method, handler) {
  if (wxApi && typeof wxApi[method] === 'function' && typeof handler === 'function') {
    wxApi[method](handler);
    return true;
  }
  return false;
}

function onTouchStart(fn) { return invokeTouch('onTouchStart', fn); }
function onTouchMove(fn) { return invokeTouch('onTouchMove', fn); }
function onTouchEnd(fn) { return invokeTouch('onTouchEnd', fn); }
function onTouchCancel(fn) { return invokeTouch('onTouchCancel', fn); }
function offTouchStart(fn) { return invokeTouch('offTouchStart', fn); }
function offTouchMove(fn) { return invokeTouch('offTouchMove', fn); }
function offTouchEnd(fn) { return invokeTouch('offTouchEnd', fn); }
function offTouchCancel(fn) { return invokeTouch('offTouchCancel', fn); }

/** 基础库 2.19.0+ 支持 WebAudio；不可用时返回 null，由音频模块静默降级 */
function createAudioContext() {
  if (!wxApi || typeof wxApi.createWebAudioContext !== 'function') return null;
  try {
    return wxApi.createWebAudioContext();
  } catch (e) {
    console.warn('[adapter] createWebAudioContext failed:', e && e.message ? e.message : e);
    return null;
  }
}

function getStorage(key) {
  if (!wxApi || typeof wxApi.getStorageSync !== 'function') return null;
  try {
    return wxApi.getStorageSync(key);
  } catch (e) {
    console.warn('[adapter] getStorageSync failed:', key);
    return null;
  }
}

function setStorage(key, value) {
  if (!wxApi || typeof wxApi.setStorageSync !== 'function') return false;
  try {
    wxApi.setStorageSync(key, value);
    return true;
  } catch (e) {
    console.warn('[adapter] setStorageSync failed:', key);
    return false;
  }
}

function onShow() { return invokeTouch('onShow', app.onShow); }
function onHide() { return invokeTouch('onHide', app.onHide); }
function onAudioInterruptionBegin() {
  return invokeTouch('onAudioInterruptionBegin', app.onAudioInterruptionBegin);
}
function onAudioInterruptionEnd() {
  return invokeTouch('onAudioInterruptionEnd', app.onAudioInterruptionEnd);
}
function onError() { return invokeTouch('onError', app.onError); }
function onUnhandledRejection() {
  return invokeTouch('onUnhandledRejection', app.onUnhandledRejection);
}

function getLaunchOptions() {
  if (!wxApi || typeof wxApi.getLaunchOptionsSync !== 'function') return null;
  try {
    return wxApi.getLaunchOptionsSync();
  } catch (e) {
    return null;
  }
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

function vibrateLight() {
  if (wxApi && typeof wxApi.vibrateShort === 'function') {
    try {
      wxApi.vibrateShort({ type: 'light', fail: function () {} });
    } catch (e) {
      // 无震动能力时静默降级
    }
  }
}

function registerAppLifecycle() {
  onShow();
  onHide();
  onAudioInterruptionBegin();
  onAudioInterruptionEnd();
  onError();
  onUnhandledRejection();
}

module.exports = {
  getSystemInfo: getSystemInfo,
  createCanvas: createCanvas,
  onTouchStart: onTouchStart,
  onTouchMove: onTouchMove,
  onTouchEnd: onTouchEnd,
  onTouchCancel: onTouchCancel,
  offTouchStart: offTouchStart,
  offTouchMove: offTouchMove,
  offTouchEnd: offTouchEnd,
  offTouchCancel: offTouchCancel,
  createAudioContext: createAudioContext,
  getStorage: getStorage,
  setStorage: setStorage,
  onFrame: onFrame,
  cancelFrame: cancelFrame,
  getLaunchOptions: getLaunchOptions,
  vibrateLight: vibrateLight,
  registerAppLifecycle: registerAppLifecycle
};
