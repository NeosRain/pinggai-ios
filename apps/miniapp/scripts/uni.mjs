import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const args = process.argv.slice(2)
const enableCommunity = args[0] === '--community'
if (enableCommunity) args.shift()
const community = enableCommunity || process.env.VITE_COMMUNITY === '1'
const iosShell = process.env.IOS_SHELL === '1' && args[0] === 'build' && !args.includes('-p')
const result = spawnSync(process.execPath, [require.resolve('@dcloudio/vite-plugin-uni/bin/uni.js'), ...args], {
  stdio: 'inherit',
  env: {
    ...process.env,
    VITE_COMMUNITY: community ? '1' : '0',
    // uni-app 在 Vite 配置加载前读取条件编译上下文。
    UNI_CUSTOM_CONTEXT: JSON.stringify({ COMMUNITY: community, IOS_SHELL: iosShell }),
  },
})
if (result.error) throw result.error
process.exitCode = result.status ?? 1
