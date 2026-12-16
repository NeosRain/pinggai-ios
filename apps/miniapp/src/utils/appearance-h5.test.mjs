// 社区开启的 H5 构建后运行：node --test src/utils/appearance-h5.test.mjs
// MINIAPP_PLAYWRIGHT_MODULE 可指向预装的 playwright-core 模块 file URL。
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { preview } from 'vite'

test('H5 顶栏在配色切换和跨页导航后显示当前面色', async context => {
  const { chromium } = await import(process.env.MINIAPP_PLAYWRIGHT_MODULE ?? 'playwright-core')
  const server = await preview({
    configFile: false,
    root: fileURLToPath(new URL('../../', import.meta.url)),
    build: { outDir: 'dist/build/h5' },
    preview: { host: '127.0.0.1', port: 0 },
  })
  context.after(() => server.httpServer.close())
  const { port } = server.httpServer.address()
  const browser = await chromium.launch({ channel: 'chrome' })
  context.after(() => browser.close())

  for (const { scheme, green, blue, orange } of [
    { scheme: 'light', green: 'rgb(255, 255, 253)', blue: 'rgb(255, 255, 255)', orange: 'rgb(255, 255, 255)' },
    { scheme: 'dark', green: 'rgb(24, 33, 27)', blue: 'rgb(26, 33, 48)', orange: 'rgb(33, 30, 26)' },
  ]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme })
    await page.route('**/api/**', route => route.fulfill({ json: [] }))
    const routeView = route => page.locator(`uni-page[data-page="${route}"]:visible`)
    const selectTab = label => page.locator('.uni-tabbar__label', { hasText: label }).click()
    const selectPalette = label => page.locator('.palette-option', { hasText: label }).click()
    async function expectHeader(route, color) {
      const header = routeView(route).locator('.uni-page-head')
      const actual = await header.evaluate(element => getComputedStyle(element).backgroundColor)
      assert.equal(actual, color, `${scheme} ${route}`)
    }

    await page.goto(`http://127.0.0.1:${port}/#/pages/me/index`)
    await expectHeader('pages/me/index', green)
    await selectPalette('雾蓝')
    await expectHeader('pages/me/index', blue)
    await selectTab('校园')
    await expectHeader('pages/campus/index', blue)
    await selectTab('我的')
    await expectHeader('pages/me/index', blue)
    await selectPalette('暖灰橙')
    await expectHeader('pages/me/index', orange)
    await routeView('pages/me/index').getByText('社区', { exact: true }).click()
    await expectHeader('pkg-community/index', orange)
    await routeView('pkg-community/index').getByText('圈子目录', { exact: true }).click()
    await expectHeader('pkg-community/directory', orange)
    await page.close()
  }
})
