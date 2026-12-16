import { onReady, onShow } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'

// 跟随网站 apps/web/public/brand/theme.css 的论坛配色。
const palettes = {
  e: {
    name: '墨蓝',
    light: {
      bg: '#f4f5f7', surface: '#ffffff', control: '#eef0f3', line: '#e3e6eb',
      fg: '#1f2329', muted: '#646a73', accentFill: '#3370ff', accentText: '#2f5bd3',
      accentAction: '#2b63e8', accentFg: '#ffffff', shadow: '0 1px 2px rgba(20, 24, 31, .06), 0 3px 10px rgba(20, 24, 31, .04)',
    },
    dark: {
      bg: '#0f1115', surface: '#17191e', control: '#20232a', line: '#2a2e36',
      fg: '#e6e8eb', muted: '#9097a3', accentFill: '#4c7dff', accentAction: '#4c7dff', accentText: '#7aa2ff',
      accentFg: '#0b0d12', shadow: 'none',
    },
  },
  d: {
    name: '石墨紫',
    light: {
      bg: '#f6f6f8', surface: '#ffffff', control: '#efeff3', line: '#e4e4ea',
      fg: '#1d1d22', muted: '#66667a', accentFill: '#7048e8', accentText: '#6741d9',
      accentAction: '#7048e8', accentFg: '#ffffff', shadow: '0 1px 2px rgba(20, 24, 31, .06), 0 3px 10px rgba(20, 24, 31, .04)',
    },
    dark: {
      bg: '#101014', surface: '#18181d', control: '#212127', line: '#2c2c34',
      fg: '#e8e8ee', muted: '#9a9aa8', accentFill: '#8b5cf6', accentAction: '#8b5cf6', accentText: '#a78bfa',
      accentFg: '#0b0d12', shadow: 'none',
    },
  },
  f: {
    name: '瓶盖橙',
    light: {
      bg: '#f7f5f2', surface: '#ffffff', control: '#f2efea', line: '#e8e3dc',
      fg: '#2a2520', muted: '#6f665c', accentFill: '#ea580c', accentText: '#c2410c',
      accentAction: '#cf4a0c', accentFg: '#ffffff', shadow: '0 1px 2px rgba(20, 24, 31, .06), 0 3px 10px rgba(20, 24, 31, .04)',
    },
    dark: {
      bg: '#141210', surface: '#1d1a17', control: '#26221e', line: '#332e28',
      fg: '#f1ebe4', muted: '#a8a097', accentFill: '#f97316', accentAction: '#f97316', accentText: '#fb923c',
      accentFg: '#0b0d12', shadow: 'none',
    },
  },
}

type Palette = keyof typeof palettes
type Scheme = 'light' | 'dark'
const STORAGE_KEY = 'tl-palette'
const scheme = ref<Scheme>('light')
const selectedPalette = ref<Palette>('e')
const tabs = [
  { route: 'pages/index/index', icon: 'schedule' },
  { route: 'pages/campus/index', icon: 'campus' },
  { route: 'pages/me/index', icon: 'me' },
]

export const palette = computed(() => selectedPalette.value)
export const paletteOptions = computed(() => (['e', 'd', 'f'] as const).map(id => ({
  id, name: palettes[id].name, swatch: palettes[id][scheme.value].accentFill,
})))
export const appearance = computed(() => palettes[palette.value][scheme.value])

const pageTheme = computed(() => {
  const colors = appearance.value
  const dark = scheme.value === 'dark'
  return {
    'color-scheme': scheme.value,
    '--tl-bg': colors.bg,
    '--tl-surface': colors.surface,
    '--tl-control': colors.control,
    '--tl-line': colors.line,
    '--tl-fg': colors.fg,
    '--tl-muted': colors.muted,
    '--tl-accent-fill': colors.accentFill,
    '--tl-accent-text': colors.accentText,
    '--tl-accent-action': colors.accentAction,
    '--tl-accent-fg': colors.accentFg,
    '--tl-danger': dark ? '#fca5a5' : '#b91c1c',
    '--tl-card-border': dark ? colors.line : 'transparent',
    '--tl-shadow': colors.shadow,
  }
})

function reportChromeError({ errMsg }: { errMsg: string }) {
  console.warn('外观同步失败', errMsg)
}

function syncPageChrome() {
  const pages = getCurrentPages()
  const current = pages[pages.length - 1]
  if (!current) return

  const colors = appearance.value
  const dark = scheme.value === 'dark'
  // #ifdef MP-WEIXIN
  uni.setNavigationBarColor({
    frontColor: dark ? '#ffffff' : '#000000',
    backgroundColor: colors.surface,
    fail: reportChromeError,
  })
  uni.setBackgroundColor({
    backgroundColor: colors.bg, backgroundColorTop: colors.bg, backgroundColorBottom: colors.bg,
    fail: reportChromeError,
  })
  // #endif

  if (!tabs.some(tab => tab.route === current.route)) return
  uni.setTabBarStyle({
    color: colors.muted, selectedColor: colors.accentText, backgroundColor: colors.surface,
    borderStyle: dark ? 'white' : 'black',
    fail: reportChromeError,
  })
  const paletteSuffix = palette.value === 'e' ? '' : `-${palette.value}`
  tabs.forEach(({ icon }, index) => {
    let path = `static/tabbar/${icon}-${scheme.value}`
    // #ifdef H5
    // H5 的底栏组件会按当前页面路径解析相对地址。
    path = '/' + path
    // #endif
    uni.setTabBarItem({
      index, iconPath: `${path}.png`, selectedIconPath: `${path}-active${paletteSuffix}.png`,
      fail: reportChromeError,
    })
  })
}

let chromeUpdate: ReturnType<typeof setTimeout> | undefined
function queueChromeUpdate() {
  // 等页面注册和框架的 theme.json 配色应用完成，再设置当前页面的原生栏。
  clearTimeout(chromeUpdate)
  chromeUpdate = setTimeout(syncPageChrome, 0)
}

function applyAppearance() {
  // #ifdef H5
  for (const [property, value] of Object.entries(pageTheme.value)) {
    document.documentElement.style.setProperty(property, value)
  }
  // #endif
  queueChromeUpdate()
}

export function initAppearance() {
  const saved = uni.getStorageSync(STORAGE_KEY)
  if (saved === 'e' || saved === 'd' || saved === 'f') selectedPalette.value = saved
  scheme.value = uni.getAppBaseInfo().theme === 'dark' ? 'dark' : 'light'
  uni.onThemeChange(({ theme }) => {
    scheme.value = theme === 'dark' ? 'dark' : 'light'
    applyAppearance()
  })
  applyAppearance()
}

export function selectPalette(next: Palette) {
  if (next === palette.value) return
  try {
    uni.setStorageSync(STORAGE_KEY, next)
  } catch (error) {
    console.warn('配色保存失败', error instanceof Error ? `${error.name}: ${error.message}` : String(error))
    uni.showToast({ title: '配色保存失败，请重试', icon: 'none' })
    return
  }
  selectedPalette.value = next
  applyAppearance()
}

export function usePageAppearance() {
  onShow(queueChromeUpdate)
  onReady(queueChromeUpdate)
  return pageTheme
}
