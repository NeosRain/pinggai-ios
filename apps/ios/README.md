# 瓶盖校区 · iOS

面向高校学生的校园社区与工具。应用内置社区版 H5，通过 Capacitor 访问 https://www.newrain.top 。仅提供未签名 IPA，需自行签名安装。

## 使用 Sideloadly 侧载

1. 从 Releases 下载 `pinggai-ios-unsigned.ipa`。从 Actions 下载时，先解开外层 ZIP，保留 IPA 完整。
2. 在电脑上从 [Sideloadly 官网](https://sideloadly.io/) 安装工具。用数据线连接 iPhone，解锁并信任这台电脑。
3. 打开 Sideloadly，选中自己的设备，拖入 IPA，输入自己的 Apple ID，点击 Start。仅在本机工具中完成登录与双重认证。
4. 安装后，在「设置 → 通用 → VPN 与设备管理」里信任对应开发者。若系统提示开启开发者模式，前往「设置 → 隐私与安全性 → 开发者模式」，按提示重启并确认。
5. 打开瓶盖校区。免费 Apple ID 的签名有效期为 7 天，每台设备最多同时安装 3 个此类 App。到期前用同一账号、同一应用标识重新签名覆盖安装，避免卸载导致本地数据丢失。

## 从源码构建

在 macOS 安装 Xcode 和 Node.js LTS（至少 24），在仓库根目录执行

```sh
(cd apps/miniapp && npm ci)
cd apps/ios
npm ci
npm run build:h5
npx cap sync ios
```

随后打开 `ios/App/App.xcodeproj`，或在 GitHub Actions 手动运行 iOS unsigned IPA。推送到 main 会生成构建附件，推送标签会另外创建 Release。无需向仓库提供 Apple ID 或证书。
