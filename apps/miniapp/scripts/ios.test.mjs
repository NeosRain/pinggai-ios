import assert from 'node:assert/strict'
import test from 'node:test'
import { h5Config } from './h5-config.mjs'

test('iOS 构建用 hash 路由与相对资源，网站构建不受影响', () => {
  // 场景：仅 iOS H5 覆盖路由和资源根目录。
  assert.deepEqual(h5Config({ IOS_SHELL: '1', UNI_PLATFORM: 'h5' }), { mode: 'hash', base: './' })
  assert.deepEqual(h5Config({ UNI_PLATFORM: 'h5' }), {})
  assert.deepEqual(h5Config({ IOS_SHELL: '1', UNI_PLATFORM: 'mp-weixin' }), {})
})
