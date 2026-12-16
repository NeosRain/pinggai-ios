import assert from 'node:assert/strict'
import test from 'node:test'
import config from '../capacitor.config.ts'

test('应用标识与名称', () => {
  // 场景：加载壳配置，沿用 Android 应用标识和品牌名。
  assert.equal(config.appId, 'cn.tonglu.app')
  assert.equal(config.appName, '瓶盖校区')
})

test('启用原生网络请求', () => {
  // 场景：WebView 请求后端时，由官方插件接管网络。
  assert.equal(config.plugins.CapacitorHttp.enabled, true)
})
