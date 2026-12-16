<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app'
import { initSession } from './api/client'
import { initAppearance } from './utils/appearance'

onLaunch(() => {
  initAppearance()
  initSession()
})
</script>

<style>
/* #ifdef H5 */
:root,
/* #endif */
page {
  --tl-font: -apple-system, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
  --tl-font-size: 16px;
  --tl-section-size: 18px;
  --tl-radius-group: 12px;
  --tl-radius-button: 8px;
  --tl-radius-label: 8px;
  --tl-space-1: 4px;
  --tl-space-2: 8px;
  --tl-space-3: 12px;
  --tl-space-4: 16px;
  --tl-gutter: 16px;
  --tl-space-6: 24px;
  --tl-page-top: 20px;
  --tl-touch: 44px;
  --tl-row-height: 57px;
  --tl-row-padding: 9px;
  --tl-hairline: 1px;
  --tl-content-width: 960px;

  background: var(--tl-bg, #f4f5f7);
  color: var(--tl-fg);
  font-family: var(--tl-font);
  font-size: var(--tl-font-size);
  line-height: 1.5;
}

@media (prefers-color-scheme: dark) {
  /* #ifdef H5 */
  :root,
  /* #endif */
  page { background: var(--tl-bg, #0f1115); }
}

.page-content {
  /* 内容保持原有最大宽度，页面底色铺满整个视口。 */
  --tl-page-gutter: max(var(--tl-gutter), calc((100% - var(--tl-content-width)) / 2 + var(--tl-gutter)));
  --tl-placeholder: var(--tl-muted);
  box-sizing: border-box;
  padding: var(--tl-page-top) var(--tl-page-gutter);
  background: var(--tl-bg);
  color: var(--tl-fg);
  /* #ifdef MP-WEIXIN */
  min-height: 100vh;
  /* #endif */
}

.page-title {
  display: block;
  font-size: var(--tl-section-size);
  font-weight: 600;
  line-height: 1.3;
}

.forum-card,
.system-group {
  box-sizing: border-box;
  border: var(--tl-hairline) solid var(--tl-card-border);
  border-radius: var(--tl-radius-group);
  background: var(--tl-surface);
  box-shadow: var(--tl-shadow);
}

/* #ifdef H5 */
.page-content .system-row,
/* #endif */
.system-row {
  display: flex;
  align-items: center;
  gap: var(--tl-space-3);
  box-sizing: border-box;
  width: 100%;
  min-height: var(--tl-row-height);
  margin: 0;
  padding: var(--tl-row-padding) var(--tl-space-4);
  border-radius: var(--tl-radius-button);
  background: transparent;
  color: var(--tl-fg);
  font-family: var(--tl-font);
  font-size: 15px;
  line-height: 1.5;
  text-align: left;
  white-space: normal;
}

.system-row::after { border: 0; }

.muted { color: var(--tl-muted); }
.error { color: var(--tl-danger); }

/* #ifdef H5 */
.page-content .action,
/* #endif */
.action {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: var(--tl-touch);
  margin: 0;
  padding: var(--tl-space-2) var(--tl-space-3);
  border: 0;
  border-radius: var(--tl-radius-button);
  background: var(--tl-control);
  color: var(--tl-fg);
  font-family: var(--tl-font);
  font-size: 15px;
  line-height: 1.5;
  white-space: normal;
}

.action::after { border: 0; }
.action.action-primary { background: var(--tl-accent-action); color: var(--tl-accent-fg); }
/* #ifdef H5 */
.page-content .action[disabled],
/* #endif */
.action.action-primary[disabled],
.action[disabled] { background: var(--tl-control); color: var(--tl-muted); }

/* #ifdef H5 */
.uni-page-head {
  /* 框架会把 theme.json 的默认底色写入顶栏行内样式。 */
  background-color: var(--tl-surface) !important;
  border-bottom: var(--tl-hairline) solid var(--tl-line);
}

.uni-page-head__title {
  color: var(--tl-fg);
  font-family: var(--tl-font);
}

.uni-tabbar .uni-tabbar-border { background-color: var(--tl-line) !important; }

uni-modal .uni-modal {
  border: var(--tl-hairline) solid var(--tl-card-border);
  border-radius: var(--tl-radius-group);
  background: var(--tl-surface);
  color: var(--tl-fg);
  box-shadow: var(--tl-shadow);
}

uni-modal .uni-modal__bd { color: var(--tl-fg); text-align: left; }
/* #endif */
</style>
