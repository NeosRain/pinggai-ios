// 在小程序工作目录构建微信产物后运行：node --test src/utils/appearance.test.mjs
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { setTimeout as tick } from 'node:timers/promises'
import test from 'node:test'
import * as vue from 'vue'

const build = new URL('../../dist/build/mp-weixin/', import.meta.url)
const moduleSource = readFileSync(new URL('utils/appearance.js', build), 'utf8')

function setup(saved, theme = 'light', route = 'pages/index/index') {
  const result = { route, saved, icons: [] }
  const uni = {
    getStorageSync: () => result.saved,
    setStorageSync(key, value) {
      assert.equal(key, 'tl-palette')
      result.saved = value
    },
    getAppBaseInfo: () => ({ theme }),
    onThemeChange: callback => { result.changeTheme = theme => callback({ theme }) },
    setNavigationBarColor(options) {
      result.nav = options
      result.navRoute = result.route
    },
    setBackgroundColor: options => { result.background = options },
    setTabBarStyle: options => { result.tabBar = options },
    setTabBarItem: options => { result.icons[options.index] = options },
  }
  const vendor = {
    ...vue,
    index: uni,
    onShow: callback => { result.show = callback },
    onReady() {},
  }
  const appearance = {}
  new Function('require', 'exports', 'getCurrentPages', moduleSource)(
    () => vendor, appearance, () => [{ route: result.route }],
  )
  Object.assign(result, appearance, { tokens: appearance.usePageAppearance() })
  appearance.initAppearance()
  return result
}

test('启动恢复已保存的配色并设置原生栏', async () => {
  const restored = setup('d', 'dark')
  await tick(0)
  assert.equal(restored.tokens.value['--tl-bg'], '#101014')
  assert.equal(restored.nav.backgroundColor, '#18181d')
  assert.equal(restored.tabBar.selectedColor, '#a78bfa')
})

test('墨蓝为默认且底栏选中色为墨蓝', async () => {
  // 场景：首次打开时，日夜底栏选中色与对应墨蓝强调文字一致。
  for (const [scheme, color] of [['light', '#2f5bd3'], ['dark', '#7aa2ff']]) {
    const app = setup('', scheme)
    await tick(0)
    assert.equal(app.palette.value, 'e')
    assert.equal(app.tabBar.selectedColor, color)
  }
})

test('未知的存储值回落为墨蓝', () => {
  // 场景：存储的配色已失效时，恢复墨蓝日间背景。
  const unknown = setup('retired')
  assert.equal(unknown.palette.value, 'e')
  assert.equal(unknown.tokens.value['--tl-bg'], '#f4f5f7')
})

test('配色切换立即更新已打开页面并写入存储', async () => {
  const app = setup('')
  const secondPage = app.usePageAppearance()
  app.selectPalette('f')
  assert.equal(app.saved, 'f')
  assert.equal(app.tokens.value['--tl-bg'], '#f7f5f2')
  assert.equal(secondPage.value['--tl-accent-action'], '#cf4a0c')
  await tick(0)
  assert.equal(app.nav.backgroundColor, '#ffffff')
  assert.equal(app.tabBar.selectedColor, '#c2410c')
  assert.deepEqual(app.icons.map(icon => icon.selectedIconPath), [
    'static/tabbar/schedule-light-active-f.png',
    'static/tabbar/campus-light-active-f.png',
    'static/tabbar/me-light-active-f.png',
  ])
})

test('切换配色后，微信导航栏同步到当前页和后来打开的页面', async () => {
  const app = setup('e', 'dark', 'pages/me/index')
  await tick(0)
  assert.equal(app.nav.backgroundColor, '#17191e')

  app.selectPalette('d')
  await tick(0)
  assert.equal(app.nav.backgroundColor, '#18181d')

  for (const route of ['pages/campus/index', 'pkg-community/post']) {
    app.route = route
    app.usePageAppearance()
    app.show()
    await tick(0)
    assert.equal(app.navRoute, route)
    assert.equal(app.nav.backgroundColor, '#18181d')
    assert.equal(app.nav.frontColor, '#ffffff')
  }
})

test('社区页跟随系统浅深，返回 Tab 后恢复对应的原生栏', async () => {
  const app = setup('f', 'light', 'pkg-community/post')
  app.changeTheme('dark')
  await tick(0)
  assert.equal(app.saved, 'f')
  assert.equal(app.tokens.value['--tl-surface'], '#1d1a17')
  assert.equal(app.nav.frontColor, '#ffffff')
  assert.equal(app.background.backgroundColor, '#141210')
  assert.equal(app.tabBar, undefined)
  app.route = 'pages/me/index'
  app.show()
  await tick(0)
  assert.equal(app.tabBar.backgroundColor, '#1d1a17')
  assert.equal(app.icons[2].selectedIconPath, 'static/tabbar/me-dark-active-f.png')
})

function luminance(hex) {
  const [red, green, blue] = hex.slice(1).match(/../g).map(pair => {
    const channel = Number.parseInt(pair, 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return red * 0.2126 + green * 0.7152 + blue * 0.0722
}

test('六种配色的文字对比度达标', context => {
  for (const palette of ['e', 'd', 'f']) {
    for (const scheme of ['light', 'dark']) {
      const app = setup(palette, scheme)
      const tokens = app.tokens.value
      const pairs = ['fg', 'muted', 'accent-text', 'danger'].flatMap(fg =>
        ['bg', 'surface', 'control'].map(bg => [fg, bg]),
      )
      pairs.push(['accent-fg', 'accent-action'])
      const ratios = pairs.map(([fg, bg]) => {
        const values = [fg, bg].map(role => luminance(tokens[`--tl-${role}`]))
        const ratio = (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05)
        assert.ok(ratio >= 4.5, `${palette}/${scheme} ${fg} / ${bg}: ${ratio.toFixed(2)}`)
        return ratio
      })
      context.diagnostic(`${palette}/${scheme} 最低 ${Math.min(...ratios).toFixed(2)}:1`)
    }
  }
})

test('六种配色的原生底栏图标都随包提供', async () => {
  for (const palette of ['e', 'd', 'f']) {
    for (const scheme of ['light', 'dark']) {
      const app = setup(palette, scheme)
      await tick(0)
      assert.equal(app.icons.length, 3)
      for (const icon of app.icons) {
        assert.ok(existsSync(new URL(icon.iconPath, build)), icon.iconPath)
        assert.ok(existsSync(new URL(icon.selectedIconPath, build)), icon.selectedIconPath)
      }
    }
  }
})
