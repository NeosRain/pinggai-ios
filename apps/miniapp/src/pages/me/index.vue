<script setup lang="ts">
// 密码登录校验与提交字段源自网站 pages/login.vue 和 utils/usernamePolicy.ts。
import { computed, onUnmounted, ref } from 'vue'
import { ApiError, login, logout, passwordResetApi, sessionUser } from '../../api/client'
import { checkLoginIdentifier } from '../../utils/login'
import { LEGAL_DOCUMENTS } from '../../utils/legal'
import { palette, paletteOptions, selectPalette, usePageAppearance } from '../../utils/appearance'
// #ifdef COMMUNITY
import { COMMUNITY_ENABLED } from '../../config/features'
import BooksEntryCard from '../../components/BooksEntryCard.vue'
// #endif

const pageTheme = usePageAppearance()

const identifier = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)
const resetStep = ref<0 | 1 | 2>(0)
const resetNotice = ref('')
const email = ref('')
const sentTo = ref('')
const captcha = ref<{ id: string; image: string } | null>(null)
const captchaAnswer = ref('')
const loadingCaptcha = ref(false)
const captchaError = ref('')
const code = ref('')
const newPassword = ref('')
const expiresInMinutes = ref(5)
const resendAt = ref(0)
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined

const seconds = computed(() => Math.max(0, Math.ceil((resendAt.value - now.value) / 1000)))
const waiting = computed(() => seconds.value > 0 && email.value.trim().toLowerCase() === sentTo.value.toLowerCase())

onUnmounted(() => clearInterval(timer))

function captchaFailed() {
  captcha.value = null
  captchaError.value = '图形验证码获取失败，请重试'
}

async function loadCaptcha() {
  if (loadingCaptcha.value) return
  captcha.value = null
  captchaAnswer.value = ''
  captchaError.value = ''
  loadingCaptcha.value = true
  try {
    captcha.value = await passwordResetApi.captcha()
  } catch {
    captchaFailed()
  } finally {
    loadingCaptcha.value = false
  }
}

function showReset() {
  email.value = identifier.value.includes('@') ? identifier.value.trim() : ''
  password.value = ''
  resetNotice.value = ''
  error.value = ''
  resetStep.value = 1
  void loadCaptcha()
}

function backToLogin() {
  code.value = ''
  newPassword.value = ''
  captcha.value = null
  captchaAnswer.value = ''
  error.value = ''
  resetStep.value = 0
}

function editEmail() {
  code.value = ''
  newPassword.value = ''
  error.value = ''
  resetStep.value = 1
  void loadCaptcha()
}

async function sendCode() {
  if (busy.value || waiting.value || !captcha.value || !captchaAnswer.value.trim()) return
  error.value = ''
  const address = email.value.trim()
  if (!address.includes('@')) {
    error.value = '邮箱格式不正确'
    return
  }
  busy.value = true
  try {
    const result = await passwordResetApi.requestCode(address, captcha.value.id, captchaAnswer.value.trim())
    sentTo.value = address
    expiresInMinutes.value = result.expiresInSeconds / 60
    now.value = Date.now()
    resendAt.value = now.value + result.cooldownSeconds * 1000
    clearInterval(timer)
    timer = setInterval(() => {
      now.value = Date.now()
      if (seconds.value === 0) clearInterval(timer)
    }, 1000)
    resetStep.value = 2
    captcha.value = null
    captchaAnswer.value = ''
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '请求失败，请稍后重试'
    await loadCaptcha()
  } finally {
    busy.value = false
  }
}

async function resetPassword() {
  if (busy.value) return
  error.value = ''
  if (!/^\d{6}$/.test(code.value.trim())) {
    error.value = '验证码错误或已过期'
    return
  }
  const passwordCharacters = Array.from(newPassword.value.replace(/([^\uFE0F\uFE0E])[\uFE0F\uFE0E]/g, '$1'))
  if (passwordCharacters.length < 8) {
    error.value = '新密码至少 8 个字符'
    return
  }
  busy.value = true
  try {
    await passwordResetApi.reset(sentTo.value, code.value.trim(), newPassword.value)
    identifier.value = sentTo.value
    backToLogin()
    resetNotice.value = '密码已重置，请使用新密码登录。'
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '重置失败，请稍后重试'
  } finally {
    busy.value = false
  }
}

async function submit() {
  if (busy.value) return
  error.value = ''
  resetNotice.value = ''
  const account = identifier.value.trim()
  if (!account || !password.value) {
    error.value = '请输入账号和密码'
    return
  }
  const validation = checkLoginIdentifier(account)
  if (validation) {
    error.value = validation
    return
  }
  busy.value = true
  try {
    await login(account, password.value)
    identifier.value = ''
    password.value = ''
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '登录失败，请重试'
  } finally {
    busy.value = false
  }
}

async function signOut() {
  if (busy.value) return
  error.value = ''
  busy.value = true
  try {
    await logout()
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '退出登录失败，请重试'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <view class="page-content profile-page" :style="pageTheme">
    <view v-if="sessionUser" class="system-group">
      <view class="system-row profile-heading">
        <view class="profile-identity">
          <view class="page-title">{{ sessionUser.displayName || sessionUser.username }}</view>
          <view class="muted profile-description">{{ sessionUser.username }}</view>
        </view>
      </view>
      <view v-if="error" class="system-row error profile-description" role="alert">{{ error }}</view>
      <button class="system-row sign-out" :disabled="busy" @click="signOut">{{ busy ? '正在退出…' : '退出登录' }}</button>
    </view>
    <view v-else class="system-group profile-guest">
      <form v-if="resetStep === 0" class="profile-form" @submit="submit">
        <view class="page-title" role="heading">账号登录</view>
        <view class="profile-description muted">可使用用户名、邮箱或注册时系统分配的 ID。</view>
        <view class="profile-fields">
          <label class="field">
            <text>账号</text>
            <input v-model="identifier" class="field-input" autocomplete="username" :maxlength="254"
              placeholder="用户名 / 邮箱" placeholder-style="color: var(--tl-placeholder)" />
          </label>
          <label class="field">
            <text>密码</text>
            <input v-model="password" class="field-input" password autocomplete="current-password" :maxlength="-1"
              placeholder="密码" placeholder-style="color: var(--tl-placeholder)" confirm-type="go" @confirm="submit" />
          </label>
        </view>
        <button class="text-action" :disabled="busy" @click="showReset">忘记密码？</button>
        <text v-if="resetNotice" class="muted profile-description" role="status">{{ resetNotice }}</text>
        <text v-if="error" class="error profile-description" role="alert">{{ error }}</text>
        <button class="action action-primary" form-type="submit" :disabled="busy">{{ busy ? '登录中…' : '登录' }}</button>
      </form>
      <view v-else>
        <button class="text-action" :disabled="busy" @click="backToLogin">返回登录</button>
        <view class="page-title" role="heading">找回密码</view>
        <form v-if="resetStep === 1" class="profile-form" @submit="sendCode">
          <view class="profile-fields">
            <label class="field">
              <text>已验证的邮箱</text>
              <input v-model="email" class="field-input" autocomplete="email" :maxlength="254" :disabled="busy" />
            </label>
            <view class="captcha-row">
              <label class="field captcha-answer">
                <text>图形验证码</text>
                <input v-model="captchaAnswer" class="field-input" :maxlength="12" :disabled="busy" />
              </label>
              <button class="text-action captcha-button" :disabled="busy || loadingCaptcha" @click="loadCaptcha">
                <image v-if="captcha" :src="captcha.image" mode="aspectFit" class="captcha-image"
                  aria-label="图形验证码" @error="captchaFailed" />
                {{ loadingCaptcha ? '加载中…' : captcha ? '换一张' : '重试' }}
              </button>
            </view>
          </view>
          <text v-if="captchaError" class="error profile-description" role="alert">{{ captchaError }}</text>
          <text v-if="error" class="error profile-description" role="alert">{{ error }}</text>
          <button class="action action-primary" form-type="submit" :disabled="busy || waiting || !captcha || !captchaAnswer.trim()">
            {{ busy ? '正在处理…' : waiting ? seconds + ' 秒后重发' : '获取邮箱验证码' }}
          </button>
        </form>
        <form v-else class="profile-form" @submit="resetPassword">
          <text class="muted profile-description recovery-note" role="status">
            如果 {{ sentTo }} 是已验证邮箱，验证码将发送至该邮箱，有效期 {{ expiresInMinutes }} 分钟。请检查收件箱和垃圾邮件。
          </text>
          <view class="profile-fields">
            <label class="field">
              <text>邮箱验证码</text>
              <input v-model="code" class="field-input" inputmode="numeric" autocomplete="one-time-code" :maxlength="6" :disabled="busy" />
            </label>
            <label class="field">
              <text>新密码（至少 8 个字符）</text>
              <input v-model="newPassword" class="field-input" password autocomplete="new-password" :maxlength="-1"
                :disabled="busy" confirm-type="go" @confirm="resetPassword" />
            </label>
          </view>
          <text v-if="error" class="error profile-description" role="alert">{{ error }}</text>
          <button class="action action-primary" form-type="submit" :disabled="busy">{{ busy ? '正在重置…' : '重置密码' }}</button>
          <button class="text-action" :disabled="busy" @click="editEmail">修改邮箱或重新获取验证码</button>
        </form>
        <text class="muted profile-description recovery-note">未绑定已验证邮箱的账号无法自助找回，可通过瓶盖校区 App 的「反馈与建议」联系我们。</text>
      </view>
    </view>

    <view class="system-group appearance">
      <text class="page-title" role="heading">外观</text>
      <view class="palette-options">
        <button v-for="option in paletteOptions" :key="option.id" class="action palette-option"
          :class="{ 'is-selected': palette === option.id }" :aria-pressed="palette === option.id"
          @click="selectPalette(option.id)">
          <view class="palette-swatch" :style="{ backgroundColor: option.swatch }" aria-hidden="true" />
          <text>{{ option.name }}</text>
        </button>
      </view>
    </view>

    <!-- #ifdef COMMUNITY -->
    <template v-if="COMMUNITY_ENABLED">
      <view class="system-group about">
        <navigator class="system-row" url="/pkg-community/index">社区</navigator>
      </view>
      <view class="about"><BooksEntryCard /></view>
    </template>
    <!-- #endif -->
    <view class="system-group about">
      <view class="system-row">
        <view>
          <text class="page-title" role="heading">关于瓶盖校区</text>
        </view>
      </view>
      <navigator v-for="(document, slug) in LEGAL_DOCUMENTS" :key="slug" class="system-row"
        :url="'/pages/legal/index?document=' + slug">{{ document.title }}</navigator>
      <view class="system-row">
        <text class="profile-description muted">本应用由学生自主开发，与任何学校及教育部门无隶属关系。</text>
      </view>
    </view>
  </view>
</template>

<style scoped>
.profile-page { --tl-content-width: 480px; }
.profile-heading { padding-block: var(--tl-space-3); }
.profile-identity { min-width: 0; overflow-wrap: anywhere; }
.profile-description { display: block; font-size: 13px; }
.system-row.error { color: var(--tl-danger); }

.profile-guest { padding: var(--tl-space-4); }
.profile-form { display: block; }
.profile-form .profile-description { margin-top: var(--tl-space-1); }
.profile-form .action { margin-top: var(--tl-space-4); }
.profile-fields { display: flex; flex-direction: column; gap: var(--tl-space-3); margin-top: var(--tl-space-4); }
.field { display: flex; flex-direction: column; gap: var(--tl-space-1); font-size: 14px; }

.field-input {
  box-sizing: border-box;
  width: 100%;
  height: var(--tl-touch);
  padding: 0 var(--tl-space-3);
  border: var(--tl-hairline) solid var(--tl-line);
  border-radius: var(--tl-radius-button);
  background: var(--tl-control);
  color: var(--tl-fg);
  font-size: 15px;
}

.field-input:focus-within { outline: 2px solid var(--tl-accent-text); }
.text-action {
  display: block;
  min-height: var(--tl-touch);
  margin: 0;
  padding: 0;
  background: transparent;
  color: var(--tl-accent-text);
  font-size: 14px;
  text-align: left;
}
.text-action[disabled] { color: var(--tl-muted); background: transparent; }
.text-action::after { border: 0; }
.captcha-row { display: flex; align-items: flex-end; gap: var(--tl-space-2); }
.captcha-answer { flex: 1; min-width: 0; }
.captcha-button { flex: 0 0 92px; text-align: center; }
.captcha-image { display: block; width: 92px; height: 32px; }
.recovery-note { margin-top: var(--tl-space-3); overflow-wrap: anywhere; }
.sign-out { color: var(--tl-danger); }
.sign-out:active { background: var(--tl-control); }
.sign-out[disabled] { color: var(--tl-muted); background: var(--tl-control); }
.appearance, .about { margin-top: var(--tl-space-4); }
.appearance { padding: var(--tl-space-4); }
.palette-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--tl-space-2);
  margin-top: var(--tl-space-3);
}
.palette-options .palette-option {
  flex-direction: column;
  gap: var(--tl-space-1);
  padding: var(--tl-space-2) var(--tl-space-1);
  border: 1px solid transparent;
  font-size: 13px;
  text-align: center;
}
.palette-options .palette-option.is-selected {
  border-color: var(--tl-accent-text);
  color: var(--tl-accent-text);
  font-weight: 600;
}
.palette-swatch { width: 18px; height: 18px; border-radius: 50%; }
</style>
