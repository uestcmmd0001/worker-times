# 准点

macOS / Windows 桌面下班倒计时与待办面板。打卡时间和任务保存在本机。

- 默认周一至周五上班，08:30 打卡、11:30 午休、13:30 复工、17:10 下班。
- 08:30 及以前打卡，17:10 下班。08:31 至 09:00 按迟到分钟数顺延。09:00 之后点击按钮可补录当天有效时间。
- 今日显示当天与逾期未完成事项，本周显示明天到周日的事项。两个列表都支持行内录入和删除，删除后可以撤销。
- 从标题栏拖动窗口。设置中可开启置顶和登录自启，收起后从菜单栏或系统托盘恢复。

## 开发和构建

安装 Node.js 20 或更新版本、Rust stable 以及目标平台的 [Tauri 构建前置条件](https://v2.tauri.app/start/prerequisites/)。

```sh
npm ci
npm test
npm run tauri -- dev
```

`npm run dev` 可在浏览器预览交互。桌面功能通过 Tauri 应用提供。

在 macOS 上运行 `npm run tauri -- build --bundles app,dmg`，在 Windows 上运行 `npm run tauri -- build --bundles nsis`。安装后可在应用设置中开启登录后自动启动。

浏览器回归检查：先运行 `npx playwright install chromium`，再运行 `npm run test:ui`。
