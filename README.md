# eosawiki-kkbotpro-desktop

EOSA KOOK Bot Pro Windows 桌面应用（Electron）。

界面与预览空间 `kookzhuo-mian-ying-yong-uiyu-lan` 1:1 对齐：主页 + 发送中心 / 每日简报 / 白名单审核 / 在线玩家四页、Talk 私密同步频道入口、检查更新与更新提示项、翻牌读秒（每数字一张牌、只个位翻）、审核记录纵向匀速循环滚动（上下淡入淡出、悬停暂停、整卡吸顶、今日小结在下方）、频率实时显示（实际几秒拉/回就显示几秒）、密钥无前缀点击复制、数字步进器、规划图只显示「点击查看规划图」按钮（原图平常不显示）。

功能逻辑照搬正式版说明；只桌面外壳和真实接口适配不同。

## 运行与打包

```powershell
npm install
npm start
npm run check
npm run dist:win
```

Windows 打包为 NSIS 安装包 + Portable 便携版，输出到 `dist/`，文件名分别为 `EOSA-KOOK-Bot-Pro-<版本>-x64-Setup.exe` 与 `EOSA-KOOK-Bot-Pro-<版本>-x64-Portable.exe`。

Linux 交叉打包（无 Wine 时）：先装 `nsis`（makensis），再运行 `bash scripts/build-windows-local.sh`，会生成安装版、便携版与 `dist/latest.yml`。

## 自动更新

使用 electron-updater 检查 GitHub Releases（OwenTydon/eosawiki-kkbotpro-desktop）。发布新版时在 GitHub Release 上传打包产物与 `latest.yml`，应用内「检查更新」与启动自动检查会读取。开发模式不检查真实更新。

## 配置与未实测

真实服务器接口留配置位：复制 `config/config.example.json` 的结构到应用数据目录 `config.json`，填 `server.baseUrl` 与 `server.talkChannelId`。未配置时界面保持演示数据。

未实测：真实发送、真实白名单上组/过白、txAdmin 登录、规划图真实识别、服务器直连专线（目标约 1 秒内，现留言板方式 60 秒拉 / 20 秒回）、GitHub Releases 真实更新下载安装、Windows 真机打包安装。

不硬编码机器人 token、txAdmin 账号密码、对接密钥；本地加密保险箱按主人要求先不做。
