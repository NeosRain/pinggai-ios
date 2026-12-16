export function h5Config(env) {
  return env.IOS_SHELL === '1' && env.UNI_PLATFORM === 'h5'
    ? { mode: 'hash', base: './' }
    : {}
}
