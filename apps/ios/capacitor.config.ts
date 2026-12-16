import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'cn.tonglu.app',
  appName: '瓶盖校区',
  webDir: 'www',
  plugins: { CapacitorHttp: { enabled: true } },
}

export default config
