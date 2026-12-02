// 讯飞语音听写鉴权：凭证读取 + 签名 URL 构造
// 抽成纯函数的两个理由：
//   1) 凭证必须走环境变量，缺哪个要能明确报出来 —— 这段逻辑不能再散在 index.js 里靠人眼查；
//   2) 签名是 RFC1123 时间 + HMAC-SHA256 + base64，写错只会得到 401，抽出来才能用固定时间跑单测。
// 不 require wx-server-sdk，本地 node 可直接跑（tools/test-secret-guard.js）。
const crypto = require('crypto')

const HOST = 'iat-api.xfyun.cn'
const PATH = '/v2/iat'
const URL_BASE = 'wss://' + HOST + PATH

// 环境变量名：云开发控制台 → 云函数 → voiceCheckin → 配置 → 环境变量
const ENV_KEYS = ['XF_APPID', 'XF_API_KEY', 'XF_API_SECRET']

function clean(v) {
  return typeof v === 'string' ? v.trim() : ''
}

// 从 process.env 这类对象里读三个凭证；返回缺失项，调用方据此决定是否直接短路
function readCreds(env) {
  const e = env || {}
  const creds = {
    appid: clean(e.XF_APPID),
    key: clean(e.XF_API_KEY),
    secret: clean(e.XF_API_SECRET)
  }
  const missing = ENV_KEYS.filter(k => !clean(e[k]))
  return {
    appid: creds.appid,
    key: creds.key,
    secret: creds.secret,
    missing: missing,
    ok: missing.length === 0
  }
}

// 讯飞要求的签名原文：三行、行尾 \n 分隔、最后一行不带 \n
function signatureOrigin(date, host) {
  return 'host: ' + (host || HOST) + '\ndate: ' + date + '\nGET ' + PATH + ' HTTP/1.1'
}

function sign(secret, date, host) {
  return crypto
    .createHmac('sha256', secret)
    .update(signatureOrigin(date, host))
    .digest('base64')
}

// 拼出带鉴权参数的 wss 地址。date 用 Date#toUTCString()（即 RFC1123），可注入以便测试。
function buildAuthUrl(creds, date, host) {
  const h = host || HOST
  const d = date || new Date().toUTCString()
  const origin =
    'api_key="' + creds.key + '", algorithm="hmac-sha256", headers="host date request-line", signature="' + sign(creds.secret, d, h) + '"'
  const authorization = Buffer.from(origin).toString('base64')
  return (
    URL_BASE +
    '?authorization=' + encodeURIComponent(authorization) +
    '&date=' + encodeURIComponent(d) +
    '&host=' + h
  )
}

module.exports = { ENV_KEYS, HOST, URL_BASE, readCreds, signatureOrigin, sign, buildAuthUrl }
