import { execFileSync } from 'node:child_process'
import { cpSync, rmSync } from 'node:fs'

execFileSync(process.execPath, ['scripts/uni.mjs', '--community', 'build'], {
  cwd: '../miniapp',
  env: { ...process.env, IOS_SHELL: '1' },
  stdio: 'inherit',
})
rmSync('www', { recursive: true, force: true })
cpSync('../miniapp/dist/build/h5', 'www', { recursive: true })
