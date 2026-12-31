# Carbon 10086 移植版：适配、部署与二次开发指南

本仓库是 [mrjoechen/luci-theme-carbon](https://github.com/mrjoechen/luci-theme-carbon) 的修改版分支，在保留上游主题完整代码的同时，通过 `port/` 目录提供一套**独立 LuCI 实例**方案：在 NRadio（鲲鹏无限）HC-WT9500 固件上，用单独的 `uhttpd` 段在 10086 端口运行 Carbon 主题，不改动原有 80 / 8080 端口上的 LuCI 实例，也不依赖符号链接。

- 上游基线：`main`（`a43fe4d`，`v1.2.6-2`）
- 实例内固定的上游主题快照：`v1.2.6-1-g987f016`（已部署验证的版本）
- 实测设备：NRadio HC-WT9500（`nradio.in`），OpenWrt 25.12-SNAPSHOT，LuCI Master `26.323.35969~aed35fe`（Lua LuCI）
- 文档更新：2026-12-31

> 只想给普通 OpenWrt 安装主题？请直接参考上游 [README.zh-CN.md](README.zh-CN.md) 的安装方式。本指南只针对本仓库新增的 `port/` 独立实例方案。

## 目录

1. [这个版本改了什么](#1-这个版本改了什么)
2. [架构与请求流程](#2-架构与请求流程)
3. [仓库与实例目录结构](#3-仓库与实例目录结构)
4. [环境要求与固件依赖](#4-环境要求与固件依赖)
5. [快速开始：配置与部署](#5-快速开始配置与部署)
6. [配置文件说明](#6-配置文件说明)
7. [回滚与卸载](#7-回滚与卸载)
8. [适配到其他路由器或固件](#8-适配到其他路由器或固件)
9. [二次开发指南](#9-二次开发指南)
10. [验证、测试与排障](#10-验证测试与排障)
11. [安全说明](#11-安全说明)
12. [许可证与第三方声明](#12-许可证与第三方声明)
13. [附录：API 与工具速查](#13-附录api-与工具速查)

---

## 1. 这个版本改了什么

### 1.1 与上游 luci-theme-carbon 的关系（本仓库基于 Carbon）

本仓库**不是从零编写的主题**，而是 [mrjoechen/luci-theme-carbon](https://github.com/mrjoechen/luci-theme-carbon)（下称“上游 Carbon”）的修改版分支（GitHub fork）。上游 Carbon 是完整、可独立安装的 Apache-2.0 OpenWrt LuCI 主题；本仓库把它的**全部源码原样保留在根目录**，只在其旁边增加一个 `port/` 移植层，用来在 NRadio HC-WT9500 固件上以独立 LuCI 实例（10086 端口）的方式运行 Carbon。

**a. 两个上游版本号的关系**

| 对象 | 上游标识 | 上游提交 | 在本仓库的位置 | 说明 |
| --- | --- | --- | --- | --- |
| 仓库根目录（上游主题源码） | `v1.2.6-2-ga43fe4d`（`v1.2.6` 之后 2 个提交） | `a43fe4d` | 根目录 `htdocs/`、`root/`、`ucode/`、`scripts/`、`tests/` 等 | 跟随上游 `main` 最新；**除 README 两处 fork 说明外零改动**，上游 `Makefile`、构建脚本、测试、安装脚本仍可直接使用 |
| 实例运行时快照 | `v1.2.6-1-g987f016` + 本地补丁（`1.2.6-r2`） | `987f016` | `port/instance/www/luci-static/carbon/**` 与 `port/instance/usr/share/carbon/version`（`1.2.6-r2`） | 运行时基于上游 `987f016` 快照；本地仅 `carbon.js` 在简洁菜单加入 iStore 入口（`store/pages`）并把 `version` 升到 `1.2.6-r2` 以刷新缓存，其余文件仍与上游逐字节一致 |

> 为什么实例不直接用根目录最新版？上游 `987f016..a43fe4d` 只改了 `carbon.js`、`topology.js`（路由过滤修复）和对应测试；实例按“已部署验证的快照”固定运行时版本，避免上游更新在未重新验证前改变线上行为。需要跟进时按 [8.4](#84-跟随上游更新) 覆盖并重新验证即可。

**b. 上游 Carbon 的哪些部分被复用**

- **前端主题资源**：`carbon.css`、`carbon.js`、`topology.js`、`brands.js`、`logo.svg`、`i18n/{de,es,fr,it,ja,ko,pt-br,ru,tr,vi,zh-cn,zh-tw}.js` 由私有外壳 `themes/carbon/{header,footer}.htm` 引入，`mediaurlbase` 固定为 `/luci-static/carbon`；`theme.name=nradio` 时整套切换为原厂 NRadio 主题，不加载 Carbon。
- **设置模型与字段命名**：`home` / `layout` / `theme` / `dashboard` / `simple_menu` / `device` 等 UCI 段名与字段语义沿用上游 Carbon 的设置设计；上游 rpcd ucode 模块 `luci.carbon_names`、`luci.carbon_update` 的逻辑被逐项移植成 Lua（`carbon10086/names.lua`、`carbon10086/settings.lua`），供 Lua LuCI 实例直接调用。
- **交互与 i18n 机制**：上游 `carbon.js` 的 `data-t` 文案替换、明暗主题切换、侧边栏/顶栏交互原样复用；实例新增文案通过 `i18n/carbon10086-zh-cn.js` 追加，不改上游 `i18n/*.js`。
- **构建与安装体系**：根目录保留上游 OpenWrt 包构建（`Makefile`、`root/`、`ucode/`、`scripts/build-css.py`、`scripts/gen-i18n.py`、`tests/`），普通 OpenWrt 用户仍可按上游 README 的 `carbon-install.sh` / opkg / apk 方式安装上游主题；10086 实例不依赖这些安装包，直接引用固定快照。

**c. 相对于上游的完整改动清单**

| 类别 | 文件 | 说明 |
| --- | --- | --- |
| 修改 | `README.md`、`README.zh-CN.md` | 各增加 4 行 Fork 说明（指向 `PORTING*.md`、`NOTICE`、`LICENSE`），其余正文保持上游原样 |
| 新增（根目录） | `NOTICE`、`PORTING.zh-CN.md`、`PORTING.md` | 许可证署名/修改声明与中英文适配文档 |
| 新增（`port/`） | `port/*.py`（9 个工具）、`port/README.md`、`port/.env.example`、`port/.gitignore`、`port/.gitattributes` | 配置读取、SSH、同步原厂资源、实例树打包、预检、部署、回滚、审计、端到端验证 |
| 新增（`port/instance/`） | 85 个文件 | 67 个项目自研/改写的叠加文件 + 18 个上游固定快照文件（17 个 Carbon 运行时文件 + `version`）；含地球选节点功能离线打包的第三方库与地图数据（`www/luci-static/carbon/openclash-earth/`，许可见 `NOTICE`） |
| 未修改 | 上游 `LICENSE`、`htdocs/**`、`root/**`、`ucode/**`、`scripts/**`、`tests/**`、`Makefile`、`package.json`、`po/**` 等 | 根目录与上游 `a43fe4d` 的 `git diff` 只显示 README / NOTICE / PORTING / port |

**d. 明确不属于上游 Carbon 的部分**

- `port/` 下的私有 wrapper、`carbon10086.*` 模块、私有视图/CBI 模型、私有 CSS/JS、工具脚本与文档：由本项目新增，不是上游 Carbon 的代码。
- 实例中一些页面改写自 **OpenWrt LuCI** 或 **NRadio / iStoreOS 固件**（如 `kp_procmgr.htm`、`nradio_wifi/*`、`admin_network/wifi.lua` 等），来源与权利见[第 12 节](#12-许可证与第三方声明)与 `NOTICE`；它们也不是上游 Carbon。
- 原厂固件静态资源不随仓库分发（`sync_shared.py` 从用户设备同步）。

**e. 如何自行核对**

```bash
# 本 fork 在 upstream/main 之上多了哪些提交
git log --oneline upstream/main..main

# 相对于上游根目录源码，只改了 README（另新增 NOTICE / PORTING / port）
git diff --name-status upstream/main..main -- . ':!port'

# LICENSE 与上游完全一致（输出为空）
git diff upstream/main main -- LICENSE

# 实例内 Carbon 快照与上游 987f016 对比：仅 carbon.js 有 DIFF（本地 iStore 简洁菜单入口），其余文件必须逐字节一致
for f in $(git ls-tree -r --name-only 987f016 htdocs/luci-static/carbon); do
  rel="port/instance/www/luci-static/carbon/${f#htdocs/luci-static/carbon/}"
  cmp <(git show 987f016:$f) <(git show HEAD:$rel) || echo "DIFF $f"
done
# version 有意升为 1.2.6-r2（本地补丁），此处会显示差异
cmp <(git show 987f016:root/usr/share/carbon/version) <(git show HEAD:port/instance/usr/share/carbon/version) || true
```

（`upstream` 指向上游仓库 `https://github.com/mrjoechen/luci-theme-carbon.git`，`origin` 指向本仓库 `https://github.com/h910056902/luci-theme-carbon.git`。）

### 1.2 总体思路

标准版 Carbon 会替换系统主题目录、影响整个 LuCI。本移植版反过来做：**固件原有 LuCI 原封不动**（80 端口的 NRadio 管理页、8080 端口的 iStoreOS 风格 LuCI 都照常工作），另建一个完全独立的实例目录与 `uhttpd` 段，营造第二个“只属于 Carbon”的 LuCI：

- 独立文档根目录（docroot）与独立 `uhttpd` 段（`uhttpd.carbon10086`，监听 `0.0.0.0:10086`）
- 独立 CGI wrapper（`<实例>/www/cgi-bin/luci`），共享系统 Lua LuCI 控制器与模型，但用**私有视图 / 私有 CBI 模型覆盖 + 回退**的方式接管页面
- 独立的登录 Cookie 名 `carbon10086_sysauth`（与主 LuCI 的 `sysauth` 隔离，互不顶号）
- 独立菜单树、独立首页、独立主题设置，可一键在本实例内切回原厂 NRadio 主题做对照（`Carbon ↔ NRadio`），不影响主 LuCI 的主题选择
- 所有增强功能只在 10086 实例内生效

### 1.3 功能清单

| 模块 | 路径 | 说明 |
| --- | --- | --- |
| 私有 wrapper | `/cgi-bin/luci`（实例内） | 独立 docroot；主题切换（`carbon`↔`nradio`）；私有视图覆盖；私有 CBI 模型覆盖；菜单树改写；Cookie 改名；`carbon-api` JSON API 入口；字节码缓存与索引缓存自动失效 |
| 私有 JSON API | `/cgi-bin/luci/carbon-api/*` | 23 个 GET + 16 个 POST 端点，供仪表盘、日志、实时页、设置页和 OpenClash 地球/流媒体/高级功能工作台调用；校验会话 + `Origin/Referer`；详见[附录](#13-附录api-与工具速查) |
| 私有 Lua 模块 | `<实例>/usr/lib/lua/carbon10086/*.lua` | `api` `data` `json` `logs` `names` `ocspeed` `openclash` `settings` `topology` `util` `wireless`；其中 `names` / `settings` 由上游 rpcd ucode 移植为 Lua，`openclash` 为本地 mihomo 控制器客户端，`ocspeed` 只读本地状态/流媒体摘要并提供受保护的 `speedswitch.sh run` 启动入口，其余为实例新增 |
| 主题外壳 | `themes/carbon/{header,header_simple,footer,footer_simple}.htm` | 把上游 Carbon 的 `carbon.css` / `carbon.js` / 私有 `carbon-luci.js` / `carbon-10086.css` 装配到 Lua LuCI 页面 |
| 登录页 | `view/sysauth.htm` | Carbon 风格登录卡片；NRadio 主题模式下保留原厂登录页 |
| 仪表盘首页 | `/admin/status/overview` → `admin_status/index.htm` | Carbon 风格总览：Hero、状态卡片、拓扑、设备列表等，数据来自 `carbon-api` |
| 实时负载 | `/admin/status/realtime/load` → `admin_status/load.htm` | 三维趋势舞台、KPI 卡片、每核心 CPU、系统状态面板 |
| 实时无线 | `/admin/status/realtime/wireless` → `admin_status/wireless.htm` | 真实 `iwinfo` 数据，不再伪造噪声值 |
| 实时流量 | `/admin/status/realtime/bandwidth` → `admin_status/bandwidth.htm` | 默认 `br-lan`，保留原厂 `/bandwidth_status/<dev>` 端点 |
| 系统日志 / 内核日志 | `/admin/status/syslog`、`/admin/status/dmesg` → `carbon/logview.htm` | 统一日志查看器，按 rsyslog 文件（`/var/log/messages` `secure` `cron` 及轮转文件）+ `dmesg` 读取，不依赖 `logread` |
| 路由 / ARP / 邻居 | `/admin/status/routes` → `admin_status/routes.htm` | 可搜索的 Carbon 风格路由表，沿用 `luci.ip` 数据源 |
| 防火墙 | `/admin/status/iptables` → `admin_status/iptables.htm` + `carbon/firewall.css` | 保留 OpenWrt LuCI 规则解析逻辑，替换为 Carbon 作用域样式 |
| 进程管理 | `/admin/status/procmgr` → `admin_status/kp_procmgr.htm` + `carbon/procmgr.css` | 进程快照、已装插件、内存详情与释放缓存；旧地址 `/status/processes` 302 重定向到此页 |
| 无线配置 | `/admin/network/wireless`（含 `radio0.network1` 等别名） | 直接复用原厂 `nradio_wifi/devcfg` CBI 模型，按 Carbon 风格渲染；旧版概览保留为隐藏页 `luci_overview`；`wireless.css` / `wireless.js` 做 Hero、频宽/信道联动、未保存提示、底部操作栏与移动端适配 |
| 主机名 | `/admin/network/hosts` | 原厂 CBI `dhcp.domain` 表格增强：Hero、计数状态标签、邻居设备下拉、空状态引导、未保存提示、吸底操作栏；**增删改、校验与 POST 语义完全沿用 CBI** |
| 网络诊断 | `/admin/network/diagnostics` → `carbon/diagnostics.htm` | 固件缺少对应 CBI 模型，改为私有页面（ping / DNS / 路由追踪等，带会话 token 校验） |
| Carbon 设置 | `/admin/system/carbon-update` → `carbon/settings.htm` | 界面语言、仪表盘布局、精简菜单、默认首页、内容宽度、Logo 上传/重置、版本信息 |
| 主题切换 | `/admin/system/carbon-theme` → `carbon/theme.htm` | 本实例在 Carbon 与原厂 NRadio 主题间切换（写入 `/etc/config/carbon` 的 `theme.name`） |
| 计划任务 | `/admin/system/crontab` | 私有本地化 `admin_system/crontab.lua`，保存逻辑与原版一致 |
| OpenClash 地球工作台 + 页面皮肤 | `/admin/services/openclash` → `carbon/openclash-earth.{css,js}` + `carbon/openclash-earth/**` + `carbon/openclash-carbon.css` + `carbon10086/openclash.lua` + `carbon10086/ocspeed.lua` | 在 OpenClash 每个页面顶部注入单张全宽卡片（不改原厂页面文件；仅本实例通过 `body.oce-simplified` 隐藏原厂标签栏/标题/卡片/表单/底部按钮等外壳）：头部含标题、“已连接”状态胶囊、OpenClash 总开关、单一“自动测速”按钮（经 `ocspeed-run` 执行与 ocspeed 页面“测速并切换”相同的 `speedswitch.sh run`，显示实时进度，运行中锁定节点/分组测速与切换；由 ocspeed 页面按钮或定时任务发起的外部测速同样会驱动按钮忙碌/进度并在完成时提示结果）和“…”溢出菜单（定时自动测速开关、地球自转开关、折叠/展开、刷新）；右侧“上次自动测速”卡片同时显示并控制 ocspeed 页面的“自动测速”定时状态（每 N 分钟、目标组，经 `ocspeed-auto` 调用 `speedswitch.sh enable|disable`）。分组测试或自动测速期间地球播放柔和的分层扫描：径向羽化的极光式柔光束、从当前出口缓慢扩散的声呐环、被光束扫过的标记出现柔光与细环、颜色随阶段由蓝→青绿→蓝紫渐变并在 90% 时收束；扫描期间暂停自转，结束后渐隐。出口节点变化时（自动测速、手动切换或撤销）播放到达动效：地球缓动到新地区（同地区则轻微推进缩放），落点显示绿色双环波纹与弹入的“已连接”标签，并让当前出口卡片、顶部连接胶囊与已打开的抽屉当前块闪亮一下，抽屉自动展开新地区；`prefers-reduced-motion` 下跳过或弱化全部动效。标签页分“地球选节点”“流媒体解锁”“高级功能”。流媒体/AI 卡片、AI 延迟面板与矩阵表头使用内联矢量品牌图标（完全离线，来源见 `NOTICE`）。高级功能页可设置 OpenClash 常用选项：代理模式（规则/全局/直连——写入 UCI 并通过本机 mihomo API `PATCH /configs` 立即生效）、TUN 模式（切换 `en_mode` 为对应的 `-tun` 模式，TUN 栈默认 `mixed`）、绕过中国大陆 IP（关闭 / 绕过大陆 / 绕过海外）、路由自身代理、UDP 代理、禁用 QUIC、IPv6 代理；需要重启的修改会一起提交到 UCI，后台重启 OpenClash，页面轮询最新摘要并显示应用遮罩直到服务恢复（自动测速进行中会拒绝应用）。地球页：离线 Canvas 2D 地球（地区聚合、已连接标记、带惯性的拖拽旋转、缩放与聚焦飞行，自转可在溢出菜单开关）、右侧栏（当前出口、4 项统计、上次自动测速 + 定时自动测速开关）与滑出式节点抽屉（地区手风琴、延迟测试、Selector / URLTest / Fallback 分组均可手动切换，其余分组类型保持只读；ocspeed 屏蔽标记仅表示不参与自动测速，被屏蔽节点仍可手动切换与测速；收藏/屏蔽徽标只读）。流媒体页：视频流媒体与 AI 服务的可达性平铺卡片（最佳延迟、可用/池数量、超时数、前 3 名、Gemini 实时徽标）、AI 延迟排行柱状图与全屏“节点 × 服务”延迟矩阵（吸顶表头、节点列固定、热度图例、当前/收藏/屏蔽标记），并注明“延迟仅为节点到站点的可达延迟，不等同于地区解锁能力”。仅读取 `ocspeed` 本地 JSON 文件；支持浅/深色、中/英、桌面/移动端；mihomo API 密钥不离开路由器；离线内置 d3-array/d3-geo/topojson-client 与 Natural Earth 数据（见 `NOTICE`）。`openclash-carbon.css`（作用域限定 `admin-services-openclash*` 且排除 `/ocspeed`）为其余表单/表格/编辑器/日志页换肤；`/ocspeed` 测速应用保持原样 |
| iStore 应用商店适配 | `/admin/store/*`（iStore 安装后由 `luci-app-store` 注册）→ `carbon/istore-carbon.css` + 实例内 3 个软链接 | 10086 实例直接复用设备上安装的 iStore：`controller/store.lua`、`view/store/main.htm` 从全局 Lua 目录加载；`/www/luci-static/istore` 与 `resources/{tasks,xterm}` 以软链接共享进实例私有 docroot（未安装 iStore 时不创建）；`istore-carbon.css` 仅在 `admin/store` 路由加载，低调化标题版本链接、把应用卡片统一为 Carbon 卡片表面，并在 ≤640px 隐藏图标下标签行、缩小图标列、允许标题换行；简洁模式菜单默认在「概览」后增加 iStore 入口 |
| 系统设置 / 管理 | `/admin/system/system`、`/admin/system/admin`、`/admin/system/flash` | 保留原厂 CBI 页面；隐藏重复的 `reset` / `argon-config`，新增 `admin`（密码/SSH 管理）并把 `flash` 指向 `flashops` |

### 1.4 与原厂固件的隔离原则

- **不修改** `/etc/config/uhttpd` 里任何已有段，只新增 `uhttpd.carbon10086`；不修改 `/etc/config/wireless`、`/etc/config/dhcp` 等业务配置（页面内保存操作除外，属于正常使用）。
- 所有文件只落在实例目录 `/overlay/nradio-apps/openwrt-luci-carbon/` 与 `/etc/config/carbon`、`/etc/config/uhttpd` 中；实例内仅有 3 个软链接（`www/luci-static/istore`、`www/luci-static/resources/{tasks,xterm}`），全部指向设备上已安装的 iStore 资源，不复制第三方文件。
- 回退时只需恢复这两个配置并停用实例段，原厂 LuCI 不受影响（见[回滚与卸载](#7-回滚与卸载)）。

---

## 2. 架构与请求流程

```
浏览器  http://<路由器>:10086/cgi-bin/luci/<path>
   │
   ▼
uhttpd 段 carbon10086  (home=<实例>/www, cgi_prefix=/cgi-bin)
   │  静态资源：<实例>/www/luci-static/**（carbon / nradio / istore-ui / resources）
   ▼
<实例>/www/cgi-bin/luci   ← 私有 wrapper（Lua）
   ├─ 记录实例根目录到 luci.config.main.carbon10086_root
   ├─ 读取 /etc/config/carbon → theme.name（carbon | nradio）
   ├─ 需要时清理模块字节码缓存 / 索引缓存
   ├─ 覆盖 luci.template.parser.parse：私有视图优先，否则回退共享视图
   ├─ 覆盖 luci.cbi.load：私有 CBI 模型优先，否则回退共享模型
   ├─ 覆盖 luci.dispatcher.createtree：Carbon 模式菜单树改写
   ├─ 覆盖 luci.dispatcher.httpdispatch：Cookie 改名（carbon10086_sysauth ↔ sysauth）
   │   并固定本实例 mediaurlbase
   ├─ /carbon-api/* 请求直接交给 carbon10086.api 处理并返回 JSON
   └─ 其余交给 luci.sgi.cgi.run() → 共享控制器 / 模型 + 私有视图
```

关键点：

1. **覆盖 + 回退**：`parser.parse()` 先看 `<实例>/usr/lib/lua/luci/view/<name>` 是否存在，存在就用私有版本，否则用系统 `/usr/lib/lua/luci/view/`。`cbi.load()` 对 `admin_system/system` 等模型同理。因此不需要复制整套 LuCI，也不需要符号链接。
2. **主题隔离**：`dsp.httpdispatch` 里把 `mediaurlbase` 固定为 `/luci-static/carbon` 或 `/luci-static/nradio`，所以即使是同一套系统控制器，输出的 CSS/JS 也落在本实例自己的 docroot 下。
3. **两套 Cookie**：浏览器只看到 `carbon10086_sysauth`；wrapper 在每个请求里把它翻译成 `sysauth` 给 LuCI，再把 LuCI 下发的 `Set-Cookie: sysauth=...` 改回 `carbon10086_sysauth`。因此 10086 与 80/8080 可同时登录、互不影响。
4. **缓存失效**：
   - 字节码缓存：wrapper 对 `carbon10086/*.lua` 的 mtime/size 做签名，变化时删除 `/tmp/luci-modulecache/` 中前缀为 `636172626F6E31303038362E`（即 `carbon10086.` 的大写十六进制）的缓存；
   - 索引缓存：`dsp.indexcache = "/tmp/luci-indexcache-carbon10086"`，当控制器 / CBI 模型 / 菜单定义 / 私有视图目录比缓存新时删除缓存；
   - 手动兜底见[排障](#10-验证测试与排障)。
5. **NRadio 主题模式**：`theme.name = nradio` 时，菜单树保持原厂结构，只额外注入 `carbon-theme` 切换入口；私有视图仍然只允许 `indexer.htm`、`carbon/theme.htm` 和 `themes/nradio/*` 覆盖，登录页使用随实例保留的原厂 `themes/nradio/sysauth.htm`。切回 `carbon` 即恢复全部定制。

---

## 3. 仓库与实例目录结构

### 3.1 仓库布局

```
luci-theme-carbon/
├── README.md / README.zh-CN.md   # 上游 README + Fork 说明
├── LICENSE                       # Apache-2.0（上游原文，未改动）
├── NOTICE                        # 修改声明、第三方与固件衍生文件说明
├── PORTING.zh-CN.md / PORTING.md # 本指南（中 / 英）
├── htdocs/ root/ ucode/ ...      # 上游主题源码（可继续跟进上游更新）
└── port/                         # ★ 独立实例移植层（本仓库新增，Apache-2.0）
    ├── instance/                 # 入库存档的叠加层（85 个文件）
    │   ├── www/cgi-bin/luci      # 私有 wrapper（可执行 0755）
    │   ├── www/luci-static/carbon/  # 私有静态资源 + 固定版本的上游主题文件
    │   └── usr/lib/lua/          # carbon10086 模块、私有视图、私有 CBI 模型
    ├── shared/                   # 运行时从路由器同步的原厂资源（不进 Git）
    ├── backup/                   # 每次部署前的本地配置快照（不进 Git）
    ├── .env / .env.example       # 连接参数模板 / 本地实际值（.env 不进 Git）
    ├── portcfg.py                # 统一读取环境变量与 port/.env
    ├── rsh.py                    # paramiko 封装（命令仅 ASCII）
    ├── sync_shared.py            # 从路由器同步原厂资源到 shared/
    ├── instance_tree.py          # 合并 instance/ + shared/ 并校验、打包
    ├── preflight.py              # 仅上传到 /tmp 做 Lua / 模板解析预检（不改路由器）
    ├── deploy_carbon10086.py     # 备份 + 上传 + 配置 uhttpd 段 + 重载 + 探活
    ├── rollback_carbon10086.py   # 恢复首次部署前的 uhttpd / carbon 备份
    ├── verify_carbon10086.py     # 端到端验证（参考设备基线 205 项）
    └── audit_carbon10086.py      # 遍历菜单页面与静态资源，检查报错 / 坏链
```

> 构建产物与临时文件（`port/.env`、`port/shared/`、`port/backup/`、`__pycache__/`）由 `port/.gitignore` 排除。

### 3.2 最终部署到路由器的实例

```
/overlay/nradio-apps/openwrt-luci-carbon/          # CARBON_REMOTE_ROOT，可配置
├── www/
│   ├── cgi-bin/luci                               # wrapper (0755)
│   └── luci-static/
│       ├── carbon/                                # 上游主题静态文件 + 私有 CSS/JS + custom/logo.*
│       ├── nradio/                                # 原厂资源（来自 shared/）
│       ├── istore-ui/                             # 原厂资源（来自 shared/）
│       └── resources/                             # LuCI / OpenClash 资源（来自 shared/）
└── usr/
    ├── lib/lua/
    │   ├── carbon10086/*.lua                      # 私有模块
    │   └── luci/
    │       ├── model/cbi/...                      # 私有 CBI 模型（2 个）
    │       └── view/...                           # 私有视图（含 themes/carbon、themes/nradio 原厂视图）
    └── share/carbon/version                       # 1.2.6-r2
```

### 3.3 三类来源文件

| 来源 | 存放位置 | 是否进 Git | 说明 |
| --- | --- | --- | --- |
| 项目自研 + 上游固定快照 | `port/instance/` | 是 | 85 个文件 = 67 个项目自研/改写文件 + 18 个上游运行时文件（`www/luci-static/carbon` 下 17 个 + `usr/share/carbon/version`）；其中包含地球选节点离线打包的第三方库与地图数据（见 `NOTICE`） |
| 原厂固件未修改资源 | `port/shared/`（先执行 `sync_shared.py`） | 否 | 221 个文件：`istore-ui` 26、`nradio` 106、`resources` 84、NRadio 主题视图 4、原厂登录页 1（存为 `themes/nradio/sysauth.htm`） |
| 构建输出 | — | — | 合并后共 **302** 个文件上传（自动忽略 `cbi.js.bak` 等垃圾文件） |

> 上游主题 `htdocs/luci-static/carbon` 在实例里有一份固定快照（来自 `987f016`），原因是它才是实际部署并验证过的运行时版本；仓库根目录则跟随上游 `main`。如果想把上游后续修复（如 `a43fe4d` 对 `carbon.js` / `topology.js` 的路由过滤修复）也用到实例里，把根目录 `htdocs/luci-static/carbon/` 中更新的文件覆盖到 `port/instance/www/luci-static/carbon/` 后重新 `preflight` → `deploy` → `verify` 即可。

---

## 4. 环境要求与固件依赖

### 4.1 路由器侧

| 项目 | 要求 / 实测值 | 说明 |
| --- | --- | --- |
| 设备 / 固件 | NRadio HC-WT9500，OpenWrt 25.12-SNAPSHOT（携带 Lua LuCI 与传统 CBI 页面） | 其他 NRadio 固件或 iStoreOS 风格固件理论可用，但需要按[第 8 节](#8-适配到其他路由器或固件)逐项核对 |
| SSH | root 可登录，具备 `uhttpd`、`uci`、`wget`、`tar`、`lua` | 脚本的远程命令全部为 ASCII / BusyBox 兼容写法 |
| 存储 | `/overlay` 可写，剩余空间约 12 MB 以上 | 实例约 6 MB；`/tmp` 需能放下约 6.5 MB 上传包与预检解包（`/tmp` 为内存盘） |
| 端口 | 10086/tcp 空闲 | 可改为其他端口（见 6.1）；已有 uhttpd 段不会被修改 |
| Lua LuCI 运行库 | `luci.cacheloader`、`luci.sgi.cgi`、`luci.template.parser`、`luci.model.uci`、`nixio` | wrapper 与私有模块依赖 |
| 原厂组件（被读取 / 引用） | `luci.nradio`、`nradio_wifi/devcfg` CBI 模型、`iwinfo`、`/www/luci-static/{istore-ui,nradio,resources}`、NRadio 主题视图 | `devcfg` 模型存在时无线页才接管；否则使用固件既有无线页面 |
| 日志系统 | `/var/log/messages`、`secure`、`cron`（rsyslog）或回退到 `dmesg` | 固件没有 `logread`，日志页直接读文件 |
| 系统工具 | `iw`、`iwinfo`、`ubus`、`ip` / 路由表、`/proc`、`/sys` | 仪表盘与实时页的数据来源 |

### 4.2 电脑侧

- Python 3.8+（作者环境为 Windows 10/11 + Python 3.10，Linux / macOS 同样可用）
- `paramiko`：`python -m pip install paramiko`
- 与路由器同一局域网，可 SSH 登录并访问 `http://<路由器>:10086`
- 可选：现代浏览器（Chrome / Edge / Firefox / Safari）用于页面核对；Git 用于拉取仓库

---

## 5. 快速开始：配置与部署

以下命令在仓库根目录执行（Windows 下可用 `python`，Linux / macOS 下可用 `python3`）。

### 5.1 获取代码

```bash
git clone https://github.com/h910056902/luci-theme-carbon.git
cd luci-theme-carbon
python -m pip install paramiko
```

### 5.2 配置连接参数

```bash
cp port/.env.example port/.env      # Windows: copy port\.env.example port\.env
```

编辑 `port/.env`（也可用同名环境变量，环境变量优先）：

```ini
CARBON_HOST=192.168.1.1
CARBON_SSH_USER=root
CARBON_SSH_PASSWORD=你的路由器root密码
# 以下可选；默认 LuCI 用同一个主机、10086 端口、同一账号密码
#CARBON_HTTP_PORT=10086
#CARBON_LUCI_USER=root
#CARBON_LUCI_PASSWORD=你的LuCI密码
```

> `port/.env` 已被 `port/.gitignore` 排除，不会进入 Git。完整变量表见 [6.1](#61-portenv-环境变量)。

### 5.3 同步原厂固件资源（一次性）

```bash
python port/sync_shared.py
```

脚本通过 SSH 从路由器只读拉取下列**原厂未修改资源**到 `port/shared/`（已加入 `.gitignore`，不随仓库分发）：

- `/www/luci-static/istore-ui/`（26 个文件）
- `/www/luci-static/nradio/`（106 个文件）
- `/www/luci-static/resources/`（84 个文件，自动跳过 `*.bak`、`*.broken*` 等垃圾文件）
- `/usr/lib/lua/luci/view/themes/nradio/{header,header_simple,footer,footer_simple}.htm`
- `/usr/lib/lua/luci/view/sysauth.htm` → 存为 `themes/nradio/sysauth.htm`（原厂登录页，NRadio 主题模式使用）

成功时最后输出：

```
shared cache: 221 files in port/shared/
PASS shared assets ready (instance tree: 306 files)
```

如果路由器上暂时不在线，也可以从固件解包目录 / rootfs 备份离线复制：

```bash
python port/sync_shared.py --from-root /path/to/router-rootfs
```

### 5.4 校验实例树

```bash
python port/instance_tree.py
```

期望输出 `instance files ...: 82`、`shared files: 221`、`total files: 303`、`OK instance tree is complete`。  
如果提示缺少 `port/shared` 资源，请回到 5.3。

### 5.5 预检（不改动路由器运行状态）

```bash
python port/preflight.py
```

脚本会在内存中按部署相同的规则打包（302 个文件，约 6.4 MB），上传到路由器 `/tmp/c10086pf/`，做以下检查后清理：

- 所有 `.lua` 文件与 CGI wrapper 的 `loadfile` 语法检查（13 个）
- 所有 `.htm` 模板的 `luci.template.parser.parse` 解析检查（31 个）
- `require` 10 个 `carbon10086.*` 模块，并跑一遍 JSON 编解码、设备名校验、语言列表等自检

确认输出中没有 `LUA_FAIL` / `TPL FAIL` / `REQUIRE ... false`。预检只写 `/tmp`，不影响正在运行的实例。

### 5.6 部署

```bash
python port/deploy_carbon10086.py
```

脚本依次执行：

1. **备份**：首次部署时把路由器上原始的 `/etc/config/uhttpd`（以及当时是否存在 `/etc/config/carbon`）备份到路由器 `/tmp/carbon10086-backup/`；每次部署还会在本地 `port/backup/<时间戳>/` 留一份 `uhttpd`、`carbon`（若存在）与 `STATE`。
2. **上传并解包**：把合并后的 302 个文件打包上传到 `/tmp/carbon10086.tar`，解包到 `CARBON_REMOTE_ROOT`（默认 `/overlay/nradio-apps/openwrt-luci-carbon`）。解包前会清理旧的私有模块/视图/静态目录；**`www/luci-static/carbon/custom/logo.*` 不会被覆盖**（打包时即排除 `custom/logo.svg`）。
3. **写入 `uhttpd` 段**：新增/覆盖 `uhttpd.carbon10086`（`enabled=1`、`listen_http=0.0.0.0:10086`、`home=<实例>/www`、`cgi_prefix=/cgi-bin`、`script_timeout=3600` 等），`uci commit uhttpd`；不改任何已有段。
4. **重载并探活**：`/etc/init.d/uhttpd reload`，在路由器本机 `wget` 请求 `http://127.0.0.1:<端口>/cgi-bin/luci/carbon-api/board`，确认出现 `HTTP/`；如果 reload 未绑定端口则自动 `restart` 再探测。
5. 打印 `PASS deploy complete` 即成功。

### 5.7 打开页面

浏览器访问 `http://<路由器IP>:10086/`，会自动跳转到登录页 `/cgi-bin/luci/admin/status/overview`，登录后进入 Carbon 总览。强刷请按 `Ctrl+F5`（避免旧 CSS/JS 缓存）。

### 5.8 验证

```bash
python port/audit_carbon10086.py       # 只读：遍历全部可见菜单页 + 页面引用的静态资源
python port/verify_carbon10086.py      # 端到端：登录 / API / 设置 / 各页面 / 主题切换 / 语言切换 / 登出
```

- `audit_carbon10086.py` 在作者设备上输出 37 条路由全部 200、`bad assets: 0`。
- `verify_carbon10086.py` 在作者设备上 205/205 PASS。注意：
  - 它包含针对作者参考设备的断言（主机名 `nradio.in`、型号 `HC-WT9500`、LAN IP `192.168.66.1`、若干客户端 MAC / 主机名等），换设备需要按[第 8 节](#8-适配到其他路由器或固件)修改；
  - 它会通过 API 修改并清理设备名、仪表盘布局、精简菜单、默认首页、内容宽度、Logo、语言，并做一次 Carbon↔NRadio 主题切换与恢复；运行后 `luci.main.lang` 会被清理逻辑置为 `auto`（跟随浏览器语言）。如果希望固定中文，请在运行后执行：

    ```bash
    ssh root@<路由器> "uci set luci.main.lang=zh_cn && uci commit luci"
    ```

    另外测试过程中可能产生 `dhcp` 之类的待提交修改（站点数据页测试），请按需 `uci revert <config>` 检查清理。

---

## 6. 配置文件说明

### 6.1 `port/.env` 环境变量

| 变量 | 默认值 | 用途 |
| --- | --- | --- |
| `CARBON_HOST` | 无（必填） | 路由器地址（SSH 与 HTTP 共用） |
| `CARBON_SSH_PORT` | `22` | SSH 端口 |
| `CARBON_SSH_USER` | `root` | SSH 用户 |
| `CARBON_SSH_PASSWORD` | 无（必填） | SSH 密码 |
| `CARBON_HTTP_HOST` | 同 `CARBON_HOST` | HTTP 验证使用的主机 |
| `CARBON_HTTP_PORT` | `10086` | HTTP 验证使用的端口 |
| `CARBON_LUCI_USER` | 同 `CARBON_SSH_USER` | LuCI 登录用户名 |
| `CARBON_LUCI_PASSWORD` | 同 `CARBON_SSH_PASSWORD` | LuCI 登录密码 |
| `CARBON_REMOTE_ROOT` | `/overlay/nradio-apps/openwrt-luci-carbon` | 路由器上的实例根目录 |
| `CARBON_LISTEN_HTTP` | `0.0.0.0:10086` | `uhttpd.carbon10086.listen_http`，同时决定探活端口 |

### 6.2 路由器 `/etc/config/uhttpd`（由部署脚本写入的段）

```
config uhttpd 'carbon10086'
	option enabled '1'
	option listen_http '0.0.0.0:10086'
	option rfc1918_filter '1'
	option max_connections '100'
	option max_requests '50'
	option network_timeout '30'
	option http_keepalive '20'
	option tcp_keepalive '1'
	option script_timeout '3600'
	option home '/overlay/nradio-apps/openwrt-luci-carbon/www'
	option cgi_prefix '/cgi-bin'
```

- `rfc1918_filter '1'`：仅允许私有网段访问（保持与固件默认 uhttpd 相同的安全约束）。
- `script_timeout '3600'`：给长耗时页面（如防火墙规则页、日志）留足时间。
- 修改端口：设置 `CARBON_LISTEN_HTTP=0.0.0.0:10086` 改为目标端口，并同步 `CARBON_HTTP_PORT`，再重新部署即可。

### 6.3 路由器 `/etc/config/carbon`

由设置页 / API / 主题切换维护，典型内容：

```
config home 'home'
	option enabled '0'

config layout 'layout'
	option content_width 'standard'

config theme 'theme'
	option name 'carbon'

config device 'dev1'
	option mac 'AA:BB:CC:DD:EE:FF'
	option name '客厅电视'
	option type 'tv'
```

| 段 | 作用 |
| --- | --- |
| `home` | 设置页“默认首页”开关（`enabled` `1`/`0`） |
| `layout` | 内容宽度：`standard` / `full` |
| `theme` | 本实例当前主题：`carbon`（默认）或 `nradio`（原厂主题） |
| `dashboard` | 仪表盘布局（`hero` `sections` `monitor` `tiles` `details` `topology`），由设置页保存 |
| `simple_menu` | 精简菜单配置（`common` `system`），由设置页保存 |
| `device` | 设备自定义名称 / 类型（按 MAC 记录），由仪表盘设备名 API 维护 |

Logo 上传文件保存在 `<实例>/www/luci-static/carbon/custom/logo.<扩展名>`（最大 256 KB，SVG 会做安全校验），部署时不会被覆盖。

### 6.4 运行时缓存与临时文件

| 路径 | 说明 |
| --- | --- |
| `/tmp/luci-indexcache-carbon10086` | 本实例的菜单索引缓存；wrapper 检测到控制器/模型/视图更新时自动删除 |
| `/tmp/luci-modulecache/636172626F6E31303038362E*` | `carbon10086.*` 模块的 Lua 字节码缓存；源文件 mtime/size 变化时自动清理 |
| `/tmp/carbon10086-modcache.sig` | 上述模块签名 |
| `/tmp/carbon10086-backup/` | 首次部署前备份的 `uhttpd` / `carbon` 与 `ORIGIN`；**`/tmp` 是 tmpfs，重启后丢失** |
| `/tmp/c10086pf/`、`/tmp/carbon10086.tar` | 仅预检/部署过程中短暂使用，结束即删 |

---

## 7. 回滚与卸载

### 7.1 一键停用（配置级回滚）

```bash
python port/rollback_carbon10086.py
```

- 恢复 `/tmp/carbon10086-backup/uhttpd`；若首次部署前存在 `/etc/config/carbon` 则恢复，否则删除；
- 清理本实例缓存，重载 `uhttpd`，并探测 10086 端口确认已关闭（输出 `SECTION_REMOVED`）；
- 实例目录保持原样（不删文件），随时可重新 `deploy`。

> 注意：`/tmp/carbon10086-backup` 位于内存盘，**路由器重启后不存在**，此时脚本会报 `MISSING_UHTTPD`。可手动回滚（7.2），或用本地 `port/backup/<时间戳>/` 里的 `uhttpd`、`carbon` 拷回路由器后再执行。

### 7.2 手动彻底卸载

```bash
# 在路由器上执行（SSH）：
uci -q delete uhttpd.carbon10086 && uci commit uhttpd
rm -f /etc/config/carbon
rm -rf /overlay/nradio-apps/openwrt-luci-carbon
rm -f /tmp/luci-indexcache-carbon10086 /tmp/carbon10086-modcache.sig
rm -f /tmp/luci-modulecache/636172626F6E31303038362E*
rm -rf /tmp/carbon10086-backup /tmp/c10086pf /tmp/carbon10086.tar
/etc/init.d/uhttpd reload
```

完成后 10086 端口关闭，80 / 8080 原厂 LuCI 与固件功能不受影响。

---

## 8. 适配到其他路由器或固件

本移植版的设计目标就是“只靠叠加层适配”：理论上换一台同类型固件（OpenWrt + **Lua LuCI** + uhttpd）只需要重新同步原厂资源、核对下表几个前提，再按需改少量常量。下面给出完整检查清单。

### 8.1 适配检查清单

| # | 检查项 | 怎么确认（在路由器 SSH 执行） | 不满足时怎么办 |
| --- | --- | --- | --- |
| 1 | 固件是 **Lua 版 LuCI**（不是纯 ucode） | `ls /usr/lib/lua/luci/sgi/cgi.lua /usr/lib/lua/luci/template.lua /usr/lib/lua/luci/cbi.lua` 均存在 | OpenWrt 24.10+ 默认 ucode LuCI 不含 Lua 运行时，**本方案不能直接套用**；只能参考思路重写 wrapper，或直接使用上游 ucode 版主题 |
| 2 | 已有 `uhttpd` 与 `/etc/config/uhttpd` | `which uhttpd; ls /etc/config/uhttpd` | 换用其它 Web 服务器需自行改写 5.6 第 3 步与 wrapper 的 CGI 环境约定（`SCRIPT_FILENAME`、`PATH_INFO`、`SERVER_PORT`） |
| 3 | 系统控制器 / CBI 模型在共享路径 | `ls /usr/lib/lua/luci/controller /usr/lib/lua/luci/model/cbi` | 路径不同需修改 wrapper 中 `private_luadir`、缓存失效目录列表 |
| 4 | 存在原厂静态资源 | `ls -d /www/luci-static/{istore-ui,nradio,resources}` | 缺哪个就从 `sync_shared.py` 的 `COLLECT` 与 `instance_tree.py` 的 `REQUIRED_SHARED` 里删掉对应条目（纯 OpenWrt 可只保留 `resources`） |
| 5 | 存在原厂主题视图 | `ls /usr/lib/lua/luci/view/themes/nradio/{header,header_simple,footer,footer_simple}.htm /usr/lib/lua/luci/view/sysauth.htm` | 非 NRadio 固件可去掉 `themes/nradio` 相关覆盖：`sync_shared.py` 不再收集它们，并让 `theme.name` 固定为 `carbon` |
| 6 | 无线接管条件 | `ls /usr/lib/lua/luci/model/cbi/nradio_wifi/devcfg.lua`；Lua 中 `require("luci.nradio").has_own_wlan()` 为真且 `has_ptype("ac")` 为假 | 不满足时 wrapper **自动跳过**接管，`/admin/network/wireless` 保持固件原页面，其它页面不受影响；想强制接管可改 wrapper 第 233–270 行的条件 |
| 7 | 日志来源 | `ls /var/log/messages /var/log/secure /var/log/cron; which logread` | 没有 rsyslog 文件时会退回 `dmesg`；如果固件只用 `logread`，可在 `logs.lua` 增加读取分支 |
| 8 | 系统工具 | `which iw iwinfo ubus ip; ls /proc/net /sys/class` | 缺少 `iw`/`iwinfo` 时无线实时页显示空状态；其余页面依赖 `/proc`、`/sys`、`ubus` |
| 9 | 端口不冲突 | `netstat -lntp \| grep 10086`（或 `ss -lntp`）为空 | 用 `CARBON_LISTEN_HTTP=0.0.0.0:<新端口>` 与 `CARBON_HTTP_PORT=<新端口>` 同时改 |
| 10 | 覆盖层路径可写 | `df -h /overlay; touch /overlay/.wtest && rm /overlay/.wtest` | 空间不足约 12 MB 时先清理；`/overlay` 不可写则需把 `CARBON_REMOTE_ROOT` 指到可写持久目录 |
| 11 | 防火墙允许局域网访问新端口 | 默认 OpenWrt `lan` 区域 `input=ACCEPT` 即可；固定 IP 热点等特殊 firewall 需放行 | 在 `/etc/config/firewall` 增加放行 10086/tcp 的规则（不改 uhttpd 已有段） |
| 12 | 网页登录账号可用 | 浏览器能登录固件原有 LuCI | verify 脚本默认用 `CARBON_LUCI_USER` / `CARBON_LUCI_PASSWORD` 登录 |

### 8.2 换设备的标准步骤

```bash
# 1. 拉取仓库并安装依赖
git clone https://github.com/h910056902/luci-theme-carbon.git
cd luci-theme-carbon
python -m pip install paramiko

# 2. 写入目标设备连接信息
copy port\.env.example port\.env        # Linux/macOS: cp port/.env.example port/.env

# 3. 同步目标固件的原厂资源（覆盖本地缓存）
python port/sync_shared.py

# 4. 核对实例树
python port/instance_tree.py

# 5. 只写 /tmp 的预检
python port/preflight.py

# 6. 部署到 10086 实例
python port/deploy_carbon10086.py

# 7. 浏览核对：http://<设备IP>:10086/
# 8. 验证前先按 8.3 调整 verify 里的设备基线断言
python port/audit_carbon10086.py
python port/verify_carbon10086.py
```

### 8.3 更换设备时需要改的代码位置

| 想改什么 | 位置 | 说明 |
| --- | --- | --- |
| 端口 / 实例根目录 | `port/.env` 的 `CARBON_LISTEN_HTTP`、`CARBON_REMOTE_ROOT`，以及 `CARBON_HTTP_PORT` | 无需改代码；`PROBE_PORT` 自动从 `CARBON_LISTEN_HTTP` 截取 |
| 实例专用 Cookie 名 | `port/instance/www/cgi-bin/luci` 第 349、368 行；`port/instance/usr/lib/lua/carbon10086/api.lua` 第 46 行 | 三处必须一致，修改后清理浏览器旧 Cookie 并重新部署 |
| 缓存文件名 / 模块名单 | wrapper 第 48 行模块列表、第 55 行 `/tmp/carbon10086-modcache.sig`、第 76/153 行 `/tmp/luci-indexcache-carbon10086` | 新增 `carbon10086/*.lua` 模块时务必加入第 48 行名单，否则刷新源码后字节码缓存可能不失效 |
| 默认主题条目标题 / 菜单项 | wrapper 第 157–175、195–331 行 `dsp.createtree()` | 例如把 `admin_system/admin` 注入改成别的东西、隐藏/新增菜单 |
| 主题静态文件快照 | `port/instance/www/luci-static/carbon/` | 想升级到更新上游时，把根目录 `htdocs/luci-static/carbon/` 里更新过的文件拷进来并同步 `root/usr/share/carbon/version` |
| 验证基线断言 | `port/verify_carbon10086.py` | 主机名 `nradio.in`、型号 `HC-WT9500`、LAN 网段 `192.168.66.x`、参考客户端 MAC / 主机名、菜单项数量与名称、页面文案等。在别的设备上跑会有一批 FAIL，**先改断言**再判断移植是否成功 |
| 必须存在的文件清单 | `port/instance_tree.py` 的 `REQUIRED_OVERLAY` / `REQUIRED_SHARED` | 增删实例文件或原厂资源时同步维护，保证缺文件时打包直接失败而不是部署半成品 |
| 原厂资源收集清单 | `port/sync_shared.py` 的 `COLLECT` | 固件路径不同（例如登录页不在 `/usr/lib/lua/luci/view/sysauth.htm`）在这里改映射 |

### 8.4 跟随上游更新

```bash
git fetch upstream
git checkout main
git merge upstream/main          # 解决 README / 冲突（通常不会碰到 port/）
git push origin main
```

- 仓库根目录的 `htdocs/`、`root/`、`ucode/` 等直接跟随上游；上游 `Makefile` 与 `scripts/check-version.sh` 仍可照常用于开发。
- `port/instance/` 里的上游主题文件是一份**固定快照**，不会随 merge 自动变化；确认要升级实例运行时，手动同步变化的文件，然后走一遍完整验证流程：

  ```bash
  python port/preflight.py
  python port/deploy_carbon10086.py
  python port/audit_carbon10086.py
  python port/verify_carbon10086.py
  ```

- 本仓库发布时，实例快照为 `987f016`（`v1.2.6-1`），仓库根目录为 `a43fe4d`（`v1.2.6-2`，仅多一个 `carbon.js` / `topology.js` 路由过滤修复）。如果要把这个修复也用到实例里，只需覆盖实例快照里的 `carbon.js`、`topology.js` 两个文件后重新部署验证。

### 8.5 固件升级 / 恢复出厂之后

- **保留配置升级**：`/overlay` 中的实例目录与 `/etc/config/{uhttpd,carbon}` 通常保留；但固件可能更新 `/www/luci-static/*` 原厂资源、CBI 模型或视图。升级后重新执行 `sync_shared.py` → `instance_tree.py` → `preflight.py` → `deploy_carbon10086.py` → 审计/验证。
- **恢复出厂**：`/overlay` 与 `/etc/config` 会被清空，10086 实例随之消失，固件自带的 80/8080 LuCI 不受影响；按 5.2 起重新部署即可。建议升级前把 `port/instance/`（含 `custom/logo.*` 如需保留）与 `port/.env` 留在电脑上。
- wrapper 会对比 `/usr/lib/lua/luci/controller`、`model/cbi`、`/usr/share/luci/menu.d` 的 mtime 并自动清空私有索引缓存，一般不需要手动清 `/tmp`。

---

## 9. 二次开发指南

### 9.1 代码地图（改哪里）

| 需求 | 文件 | 备注 |
| --- | --- | --- |
| 请求入口 / 路由 / 菜单 / 主题模式 / Cookie / 缓存 | `port/instance/www/cgi-bin/luci`（387 行） | 修改后必须重新 `preflight`（语法检查）并 `deploy` |
| 新增 API | `port/instance/usr/lib/lua/carbon10086/api.lua` + 对应模块 | 参见 9.3 |
| 数据采集（系统 / 网络 / 温度 / 连接跟踪 / 设备） | `carbon10086/data.lua` | 通过 `/proc`、`/sys`、`ubus`、`ip` 等只读命令 |
| 拓扑（有线 / 路由表） | `carbon10086/topology.lua` | 解析 `ip neigh`、`brctl`/`bridge`、路由表 |
| 无线状态 | `carbon10086/wireless.lua` | `iw dev`、`ubus call ... get_client`、UCI wireless |
| 设备自定义名称 | `carbon10086/names.lua` | 按 MAC 写入 `/etc/config/carbon` 的 `device` 段 |
| Carbon 设置（仪表盘 / 精简菜单 / 语言 / 布局 / Logo） | `carbon10086/settings.lua` | 写入 `/etc/config/carbon`，语言写 `luci.main.lang` |
| 日志读取 | `carbon10086/logs.lua` | 读 `/var/log/*` 轮转文件与 `dmesg` |
| OpenClash 控制器客户端 | `carbon10086/openclash.lua` | 在本机读取运行时 YAML 的 secret/端口，只连 `127.0.0.1`；提供节点摘要、手动分组切换（Selector / URLTest / Fallback，自动分组通过 mihomo `PUT` 写入固定选择）任意节点的延迟测试、高级设置摘要与白名单写入（代理模式走 mihomo 实时 PATCH；TUN / 绕过大陆 / 流量开关写入后带保护地重启 init 脚本）；ocspeed 屏蔽标记仅作提示；密钥与配置路径不离开路由器 |
| OCSpeed 状态 / 流媒体摘要 | `carbon10086/ocspeed.lua` | 只读 `/tmp/ocspeed` 与 `/etc/openclash-helper` 下的状态、进度、`sites.json`、`nodes.json` 与分组延迟缓存；以固定路径调用 `speedswitch.sh run|enable|disable`（启动带锁与限频；定时自动测速开关与 ocspeed 页面头部开关等价，写入同一 UCI 并重建 cron）；不拼接任何用户输入 |
| JSON 编解码 | `carbon10086/json.lua` | 纯 Lua 实现，避免固件缺 `cjson` |
| 工具函数 / 命令执行 / instance_root | `carbon10086/util.lua` | `M.exec` 用 `io.popen`，调用前必须做参数白名单 |
| 公共 JS / 全局样式 | `www/luci-static/carbon/carbon-luci.js`、`carbon-10086.css` | 所有 Carbon 页面都会加载（由 header/footer 引入） |
| 各页面增强 | `wireless.{css,js}`、`hosts.{css,js}`、`logview.{css,js}`、`firewall.css`、`procmgr.css`、`realtime-embed.js`、`openclash-earth.{css,js}` + `openclash-earth/**`、`openclash-carbon.css`、`istore-carbon.css` | 由对应私有视图或路由按需引入，默认**只作用于本页/本实例**；地球选节点仅由 `footer.htm` 在 `admin/services/openclash` 路由（除 `/ocspeed` 测速应用外的全部子页）加载，地球库与地图数据全部离线内置；`openclash-carbon.css` 为 OpenClash 页面换肤，不改动原厂 CSS/JS |
| 页面模板 | `port/instance/usr/lib/lua/luci/view/**` | 私有视图覆盖共享视图 |
| 私有 CBI 模型 | `port/instance/usr/lib/lua/luci/model/cbi/**` | 目前仅 `admin_network/wifi.lua`、`admin_system/crontab.lua` |
| 中文补充文案 | `www/luci-static/carbon/i18n/carbon10086-zh-cn.js` | 约 100 条键值对，配合 `carbon.js` 的 `data-t` 机制 |
| 部署工具 | `port/*.py` | 见 3.1 与附录 |

### 9.2 请求生命周期与缓存要点

1. 修改**静态资源**（`.css` / `.js` / `i18n/*.js`）后，除了重新部署，还要提高模板里引用处的 `?v=` 版本号，否则浏览器会拿旧缓存。当前引用点：
   - `themes/carbon/header.htm`：`wireless.css?v=20261231d`、`hosts.css?v=20261231b`（以及 Carbon 内建资源）；
   - `themes/carbon/footer.htm`：`carbon-luci.js?v=20261229e`、`realtime-embed.js?v=20261230c`、`wireless.js?v=20261231f`、`hosts.js?v=20261231b`、`openclash-carbon.css?v=20270101f`、`openclash-earth.js?v=20270101f`（地球加载器会给自己的 CSS/地球脚本/第三方资源自动附加同一个 `?v=`）；`admin/store` 路由按需加载 `istore-carbon.css?v=20261231a`；
   - 其他页面级资源在各自私有视图或 `carbon-10086.css` 中引用。
2. 修改 **wrapper 自身**（`www/cgi-bin/luci`）不需要清模块缓存，但它是 CGI 脚本，权限必须是 `0755`（打包脚本会统一设置）。
3. 修改 `carbon10086/*.lua`：wrapper 通过文件 `mtime:size` 签名自动清理 `/tmp/luci-modulecache/636172626F6E31303038362E*`。**新增模块**要加入 wrapper 第 48 行的 `names` 列表；仅靠 `require` 不会自动触发清理。
4. 新增/删除私有视图或 CBI 模型：wrapper 检查 `private_viewdir`、`themes/carbon` 与系统目录的 mtime，自动删除 `/tmp/luci-indexcache-carbon10086`，菜单树会在下一次请求重建。极端情况下仍看到旧菜单时，手动 `rm -f /tmp/luci-indexcache-carbon10086` 再刷新。
5. 所有私有 Lua 模块会先进入 LuCI 的字节码缓存（`luci.cacheloader`），预检脚本用系统 `luci.template.parser` 只校验语法与加载，不会把缓存写到 `/tmp/luci-modulecache`。

### 9.3 新增一个 API 端点

**GET 示例**：返回一个自定义值。

```lua
-- port/instance/usr/lib/lua/carbon10086/data.lua
function M.hello()
	return { hello = "world", time = os.time() }
end
```

在 `api.lua` 的 `GET` `handlers` 表中加一行（第 157–179 行）：

```lua
["hello"] = function() return D.hello() end,
```

**POST 示例**（携带 JSON 请求体，`body` 已解析为 Lua table）：

```lua
-- api.lua 的 POST handlers 表（第 137–147 行）
["hello-set"] = function() return { ok = true, got = body.name } end,
```

约定与注意：

- 会话校验（`carbon10086_sysauth` → `ubus session get` 且 `user == "root"`）与 POST 的 CSRF 校验（`X-Requested-With: XMLHttpRequest`，或同源 `Origin` / `Referer`）在 `api.lua` 入口**已统一处理**，新端点不要绕过。
- 返回 table 会经 `json.lua` 编码；数组要用 `J.arr({...})` 包装（空表 `{}` 编码为对象 `{}` 而非 `[]`）。`nil` 返回为 `null`。
- 未知端点返回 404 `{"error":"not_found"}`，方法不支持返回 405。
- POST JSON 体积上限 1 MB，Logo 上传上限 256 KB。
- 调试可直接在登录后的浏览器控制台执行：

  ```js
  fetch("/cgi-bin/luci/carbon-api/hello", { credentials: "same-origin" }).then(r => r.json()).then(console.log)
  ```

- 在 `port/verify_carbon10086.py` 的 `GET endpoints` 列表（`api_get` / `api_post` 调用处）补一条断言，避免后续回归漏测。

### 9.4 新增或覆盖一个页面

**A. 覆盖现有共享视图**（不改系统文件，只在 10086 实例里生效）：

1. 在 `port/instance/usr/lib/lua/luci/view/` 下按模板名建同名文件，例如覆盖 `admin_status/routes.htm`。
2. 模板开头使用 `<%+header%>`、结尾使用 `<%+footer%>`，即可套用当前实例主题外壳（Carbon 或 NRadio）；Lua 代码写在 `<% ... %>` 中，本地化用 `<%:English text%>`。
3. 私有视图解析规则：`parser.parse` 只在 `http://.../cgi-bin/luci` 对应的 `template.viewdir` 前缀路径里做替换，因此**只有通过 LuCI 模板机制渲染的页面**才会命中私有视图。
4. `theme.name = nradio` 时只允许 `indexer.htm`、`carbon/theme.htm` 与 `themes/nradio/*` 覆盖（wrapper 第 105–108 行），其它私有视图自动失效，保证原厂主题页面原汁原味。

**B. 新增一个菜单页面**：

- 用 `dsp.template("carbon/settings")` 之类的模板目标，或 `dsp.cbi("some/model")`、`dsp.alias(...)`，在 wrapper 的 `dsp.createtree()` 里向对应父节点插入节点（参考第 315–326 行 `carbon-update` 的写法：`nodes/target/title/order/leaf/module/full` 七个字段）。
- 页面自己调用 `carbon-api/*` 取数渲染，交互逻辑放到独立的 `www/luci-static/carbon/<page>.js`，并在模板中用带版本号的 `<script src>` 引入，CSS 同理。

**C. 覆盖一个 CBI 模型**：

- 直接把模型文件放到 `port/instance/usr/lib/lua/luci/model/cbi/<相对路径>.lua`；wrapper 的 `cbi.load()` 在 `model` 为相对名时优先使用私有文件。
- 当前两个例子：
  - `admin_network/wifi.lua`：仅 4 行改动，修正 WEP 模式下槽位处理，其余沿用上游 LuCI；
  - `admin_system/crontab.lua`：本地化扩写版本，保存逻辑不变。
- 覆盖 CBI 模型时保持原 `Map` 定义、`apply`/`save` 行为与校验不变，只改表现层，避免破坏 80/8080 共用的配置语义。

### 9.5 样式、主题与可访问性规范

- **只做作用域内增强**：私有 CSS 必须挂在页面根节点/专属 class 下（如 `body.cb-hosts-page`、`.cb-wireless`），不要写全局 `button {}`、`input {}` 之类会污染 OpenClash、ocspeed 等自带设计的外来页面的选择器。
- **深浅色都要可读**：Carbon 默认与暗色模式都要检查对比度；颜色优先用 `--cb-*` / Carbon 主题变量，不要硬编码只适合浅色的色值。
- **不改语义**：表单提交、CBI 校验、`apply`/`save`、隐藏字段、`cbi-*` 名称保持一致；增强脚本只做“外壳”（Hero、状态、空状态、未保存提示、吸底栏），不要替换原生 `form` 提交逻辑。
- **移动端**：≤ 768px 宽度下表格可横向滚动、按钮不溢出、吸底操作栏不遮挡最后一行（留出底部安全间距）。
- **不引入外部 CDN**：固件通常无外网或禁止外链；字体、图标、脚本全部本地化。
- **登录页**：`view/sysauth.htm` 是独立 Carbon 登录卡；它不能依赖 `carbon-luci.js`（verify 有断言“登录页跳过 carbon-luci glue”），响应式与深浅色由页面内联样式 / `carbon-10086.css` 自足。

### 9.6 语言与文案

- 页面内英文文案用 LuCI 的 `<%:...%>`，固件自带中文翻译；实例新增文案在 `i18n/carbon10086-zh-cn.js` 里追加 `"English": "中文"`，前端 `carbon.js` 根据 `document.documentElement.lang` 与 `data-t` 属性替换。
- JS 中双语可用 `window.Carbon.t()`（若存在）或按 `document.documentElement.lang` 分支。
- 语言设置页调用 `POST carbon-api/language-set`（`settings.lua` 的 `set_language`），会写入全局 `luci.main.lang`；测试脚本运行后若希望固定中文，执行 `uci set luci.main.lang=zh_cn && uci commit luci`。
- 禁止把中文写进远程 shell 命令：`rsh.run` 的远程命令只允许 ASCII，中文只存在于本地文件（部署上传的是文件字节，不受影响）。

### 9.7 推荐的修改—验证循环

```bash
# 只改 Lua 模块/模板/静态资源的语法与解析：
python port/preflight.py

# 需要上线看效果时：
python port/deploy_carbon10086.py

# 页面级冒烟（只读抓取，不改配置）：
python port/audit_carbon10086.py

# 完整回归（会改动并恢复设备名/布局/语言/主题/Logo，最后按需恢复 luci.main.lang）：
python port/verify_carbon10086.py
```

如果只改了静态 CSS/JS 且不想走完整部署，可以只用 `rsh.py` 提供的接口单文件上传调试，但**最终合并成果必须回到 `port/instance/` 并重新生成完整实例树**，保证仓库与路由器一致。

---

## 10. 验证、测试与排障

### 10.1 四层验证

| 层级 | 工具 | 做什么 | 对路由器的影响 |
| --- | --- | --- | --- |
| 1. 本地 | `instance_tree.py`、`py_compile` | 文件齐全性、叠加层覆盖顺序、tar 打包、脚本语法 | 无 |
| 2. 预检 | `preflight.py` | 上传到 `/tmp/c10086pf`：14 个 Lua `loadfile`、31 个模板 `luci.template.parser.parse`、11 个 `carbon10086.*` `require`、JSON/设备名/语言自检，结束后清理 | 仅 `/tmp`，不动运行实例 |
| 3. 部署探活 | `deploy_carbon10086.py` | 备份 → 解包 → 写 `uhttpd.carbon10086` → reload/restart → 本机 `wget` `/cgi-bin/luci/carbon-api/board` 出现 `HTTP/` | 更新实例文件与 uhttpd 段 |
| 4. 审计 + 端到端 | `audit_carbon10086.py`、`verify_carbon10086.py` | 遍历 37 条可见路由与页面引用的静态资源；执行 205 项行为断言 | 只读审计；verify 会写入并清理测试数据（见下） |

**`verify_carbon10086.py` 覆盖范围**（作者 HC-WT9500 基线 205 项全过）：

- 匿名访问：`/` 302 到总览、未登录 403 登录卡、sysauth-only 旧 Cookie 不被接受、跨 Cookie 隔离、错误密码留在登录页；
- 登录与外壳：Cookie 改名 `carbon10086_sysauth`、`Path=/cgi-bin/luci/`、菜单树只含 `admin`、Argon 配置/重复菜单隐藏、语言切换与恢复；
- API：23 个 GET 端点均 200 且校验返回结构（`logs` 另做来源/过滤/非法来源专项；`openclash` 校验分组/节点摘要、不泄露密钥/配置路径、需登录与 CSRF、非法分组/节点报错、自动分组可手动选择且屏蔽节点不被提前拒绝、高级设置结构校验 + 非法值拒绝 + 无改动往返）、POST CSRF 三种拒绝场景、设备名增删改与校验、仪表盘/精简菜单/设置写入与重置、语言切换、Logo 上传（危险 SVG 拒绝、安全 SVG 接受、旧扩展名清理、大小限制）与重置；
- 页面渲染：总览、实时负载/无线/带宽、系统/内核日志、路由表、防火墙、进程管理、无线配置（含别名）、主机名、诊断、系统设置、Carbon 设置、主题切换、登录页、内嵌地球选节点脚本、换肤样式表与静态资源的 OpenClash 页面；
- 主题与语言：Carbon ↔ NRadio 切换后外壳与登录页正确、恢复 Carbon；中英文页面文案抽查；
- 清理：测试用的设备名、布局、精简菜单、默认首页、内容宽度、Logo、主题均恢复原值。

**运行 verify 前必须知道的副作用**：

1. 它会临时创建并删除测试设备名、重置并恢复仪表盘/精简菜单/Logo 等配置；
2. 语言测试结束会把 `luci.main.lang` 清成 `auto`，若你的基线是 `zh_cn`，跑完请恢复：

   ```bash
   ssh root@<路由器> "uci set luci.main.lang=zh_cn && uci commit luci"
   ```

3. 主机名页面测试会短暂修改 `/etc/config/dhcp`，结束后应执行 `uci revert dhcp` 并确认 `md5sum /etc/config/dhcp` 与测试前一致；
4. 它包含作者设备专属断言（见 8.3），换设备请先调整。

### 10.2 常见问题与排查

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| 10086 打不开 / 连接被拒绝 | uhttpd 段未生效或端口冲突 | `uci show uhttpd.carbon10086`；`ps \| grep uhttpd`；`/etc/init.d/uhttpd reload`；`netstat -lntp \| grep 10086` |
| 502 / 500 / 空白页 | wrapper 语法错误、权限不是 0755、`SCRIPT_FILENAME` 不含 `/www/cgi-bin/luci`、缺少 `luci.sgi.cgi` | `python port/preflight.py` 看 `LUA_FAIL`；`ls -l <实例>/www/cgi-bin/luci`；`wget -S -O /dev/null http://127.0.0.1:10086/cgi-bin/luci/` 看返回 |
| 改了 Lua 没生效 | 字节码缓存或索引缓存未失效（尤其是新增模块没加进 wrapper 名单） | `rm -f /tmp/luci-indexcache-carbon10086 /tmp/carbon10086-modcache.sig; rm -f /tmp/luci-modulecache/636172626F6E31303038362E*` 后重试 |
| 改了 CSS/JS 页面没变化 | 浏览器缓存或模板 `?v=` 版本号没升 | 升版本号并重新部署；浏览器 `Ctrl+F5` |
| 一直跳登录页 / 登录后又回登录页 | 浏览器还带着旧 `sysauth`，或 Cookie 未改名；uhttpd 未透传 `PATH_INFO` | 清站点 Cookie；确认访问地址是 `http://<IP>:10086/cgi-bin/luci/...`；检查是否改了 Cookie 名但没同步三处 |
| API 返回 `403 {"error":"denied"}`（GET） | 没有有效的 `carbon10086_sysauth` 会话，或 `ubus session get` 失败 | 重新登录；确认是 root 登录；检查 `ubus call session get '{"ubus_rpc_session":"..."}'` |
| API POST 返回 403，但 GET 正常 | 反向代理改写了 Host，或跨源访问；`Origin` / `Referer` 与 `Host` 不一致 | 直接访问 `http://<IP>:10086`，不要经其它端口的反代；请求带 `X-Requested-With: XMLHttpRequest` 或同源 `Origin` |
| 10086 显示成原厂 NRadio 主题 | `/etc/config/carbon` 的 `theme.name` 被切到 `nradio`（可能上次主题切换测试中断） | 访问 `/admin/system/carbon-theme` 切回 Carbon，或 `uci set carbon.theme.name=carbon && uci commit carbon` |
| 无线页不是 Carbon 样式 | 固件不存在 `nradio_wifi/devcfg` 模型或 `luci.nradio.has_own_wlan()` 判定不接管 | 参考 8.1 第 6 项；旧版概览仍可通过隐藏路径 `/admin/network/wireless/luci_overview` 访问 |
| 日志页为空 | 固件不写 `/var/log/{messages,secure,cron}`，且 `dmesg` 被限制 | 在路由器执行 `dmesg \| tail`、`ls -l /var/log` 确认；按 8.1 第 7 项扩展 `logs.lua` |
| `sync_shared.py` 报 MISSING / WARNING | 固件没有对应原厂目录，或 SSH 密码/主机未配置 | 核对 `port/.env`；非 NRadio 固件按 8.1 第 4/5 项裁剪清单；离线可用 `--from-root` |
| `verify_carbon10086.py` 大量 FAIL | 设备与作者基线不同（主机名/型号/网段/MAC/菜单文案） | 先看前几条失败详情，多为基线断言，按 8.3 修改常量；与本机无关的用例可跳过 |
| `rollback_carbon10086.py` 报 `MISSING_UHTTPD` | 路由器重启后 `/tmp/carbon10086-backup` 丢失 | 按 7.2 手动回滚，或把本地 `port/backup/<时间戳>/uhttpd`、`carbon` 上传回 `/tmp/carbon10086-backup/` 再运行 |
| Windows 控制台中文乱码 | cp936 控制台与 UTF-8 输出冲突 | 使用 `python -X utf8 port/<script>.py`，或 `chcp 65001` |
| `ModuleNotFoundError: paramiko` | 未安装依赖 | `python -m pip install paramiko` |

### 10.3 常用只读诊断命令（SSH，ASCII）

```sh
uci show uhttpd.carbon10086
uci show carbon
uci get luci.main.lang
ls -l /overlay/nradio-apps/openwrt-luci-carbon/www/cgi-bin/luci
wget -S -O /dev/null http://127.0.0.1:10086/cgi-bin/luci/carbon-api/board 2>&1 | head -n 5
ls /tmp/luci-modulecache | head
ls -l /tmp/luci-indexcache-carbon10086 /tmp/carbon10086-modcache.sig
find /overlay/nradio-apps/openwrt-luci-carbon -type l
```

### 10.4 已知限制

- 仅支持 Lua LuCI 固件；ucode-only 固件需要重写 wrapper。
- 假定副实例与主 LuCI 共享 `/usr/lib/lua/luci` 控制器与模型；若固件把控制器放在实例私有目录，本方案不适用。
- 无线页面接管强依赖 NRadio 的 `nradio_wifi/devcfg` 模型与 `luci.nradio`；其它固件会自动退回原页面。
- 无 HTTPS（uhttpd 监听明文 HTTP，`rfc1918_filter=1` 限制私网访问），不要直接暴露到公网。
- `verify_carbon10086.py` 是参考设备回归脚本，不是通用测试套件；跨设备需改断言。
- 未在 80/8080 原厂页面内加入任何入口链接；10086 是独立入口，需要用户自行收藏或配置反向代理（反代时注意 `Host` 与 `Origin` 必须一致，否则 POST 会被 CSRF 校验拒绝）。

---

## 11. 安全说明

### 11.1 认证与会话

- **登录**：沿用 LuCI 的 root 账号与密码校验（`luci.sgi.cgi` / `luci.dispatcher`），本实例不存储、不校验明文密码。
- **Cookie 隔离**：浏览器只持有 `carbon10086_sysauth`（`Path=/cgi-bin/luci/`）。wrapper 在请求进入 LuCI 前把该 Cookie 映射成内部 `sysauth`，把响应中的 `Set-Cookie: sysauth=` 改回 `carbon10086_sysauth`，并**丢弃客户端自带的 `sysauth`**；因此 80 / 8080 的登录态不会串到 10086，反过来也一样（verify 中有专门的跨 Cookie 拒绝用例）。
- **会话校验**：JSON API 不依赖 LuCI dispatcher，直接在 `api.lua` 中取 `carbon10086_sysauth`，要求为至少 8 位十六进制字符串，再通过 `ubus call session get` 验证会话有效且 `user == "root"`，否则一律 `403 {"error":"denied"}`。

### 11.2 CSRF 与跨域

- 所有 POST API 都要求满足以下之一：`X-Requested-With: XMLHttpRequest`，或 `Origin` 与 `Host` 同源（`http://` / `https://` 完全相等），或 `Referer` 前缀为同源。三者都没有、或跨源，则 `403 denied`。
- 这样设计的原因是 uhttpd 默认**不会**把 `X-Requested-With` 透传给 CGI，所以后端以浏览器同源策略必然携带的 `Origin`（现代浏览器 POST 均带）与 `Referer` 兜底。
- **反向代理注意**：如果在 10086 前面加 Nginx/Caddy 反代，必须保持 `Host` 头与浏览器访问地址一致，并透传 `Origin` / `Referer`，否则所有写操作会被 403 拒绝。
- 读接口虽然没有 CSRF 风险，但同样要求有效 root 会话。

### 11.3 输入校验与输出转义

- **Logo 上传**（`POST carbon-api/logo-upload`）：二进制上传，最大 256 KB；按魔术字节识别 PNG / JPEG / GIF / WebP / SVG（`settings.lua` 的 `detect_type`）；SVG 额外经过 `svg_safe` 校验，拒绝带脚本、事件属性、`foreignObject`、外部引用等危险内容（`logo_unsafe`）；写入 `<实例>/www/luci-static/carbon/custom/logo.<ext>` 前删除其它扩展名的旧文件；`logo-reset` 只清理固定扩展名列表（`svg/png/webp/jpg/gif`），不拼接用户路径，无目录穿越风险。部署时 `custom/logo.svg` 已在打包阶段排除，不会覆盖用户上传的 Logo。
- **设备名 / 类型**（`names.lua`）：MAC 必须符合 `XX:XX:XX:XX:XX:XX` 格式并统一小写；名称做 UTF-8 校验、去除首尾与重复空白、限制最多 48 个字符（同时限制 192 个 UTF-16 单元 / 384 字节），拒绝控制字符与非法码点；类型只接受空 / `auto` 或白名单 `phone`、`tablet`、`pc`、`tv`、`speaker`、`game`、`printer`、`camera`、`nas`、`iot`（非法返回 `invalid_type`）；写入前把原文件内容读回做并发一致性检查（最多重试 3 次），避免覆盖同时发生的其它 UCI 修改。
- **设置项**（`settings.lua`）：`content_width` 仅 `standard|full`，仪表盘/精简菜单字段使用固定单词白名单与路径格式校验（`menu_chars_ok` / `menu_path_ok`），拒绝任意字符串；每次写入都先备份 UCI 配置、失败自动回滚（`commit_with_revert`）。
- **日志**（`logs.lua`）：`src` 只允许 `messages` / `secure` / `cron` / `kernel`，其余回退 `messages`；`lines` 限制在 100–2000；不把 `src` 拼进 shell，读取文件用 `nixio.fs`，`dmesg` 使用固定命令。
- **实时数据**：`dev-stats` 等接口对 `dev` 参数做接口名白名单/字符集校验后再读取 `/sys/class/net/<dev>/statistics/*`，不直接拼 shell；无线接口名来自 UCI / `iw` 解析结果。
- **模板输出**：视图模板中动态文本使用 LuCI 的 `<%=...%>`（自动 HTML 转义）或页面内 `esc()`；JSON 由自研 `json.lua` 编码并带 `Content-Length` 与 `Cache-Control: no-store`。
- **Lua 兼容垫片**：固件缺 `luci.util.shellquote` 时 wrapper 提供 POSIX 单引号转义实现。

### 11.4 网络暴露面

- uhttpd `carbon10086` 段启用 `rfc1918_filter '1'`，默认只接受 RFC1918 私网来源；**没有 TLS**，不要端口映射到公网，也不要在不可信网络直接使用。
- 10086 与 80 / 8080 共享同一组 root 凭据与会话后端（ubus/rpcd），因此它并不会降低设备既有的安全边界：能访问 10086 的设备按威胁模型本就处于内网可信区。确实需要外网访问时，请走 VPN 或带 HTTPS 的反向代理。
- `script_timeout '3600'` 是为防火墙规则/日志等大页面留余量，不代表单个请求真的会执行一小时；如需收紧可调小。

### 11.5 仓库与脚本的密钥卫生

- 仓库内**不包含**任何真实路由器地址、密码、Token、备份配置或抓包/探测脚本；脚本统一从环境变量或 `port/.env` 读取连接信息：
  - `port/.env` 被 `port/.gitignore` 忽略；
  - 模板 `port/.env.example` 只使用占位符（如 `192.168.1.1`、`your-router-root-password`）；
  - `Sync/build/preflight/deploy/verify/audit` 的远程交互仅依赖 SSH / HTTP 账号密码。
- `openclash.lua` 在路由器本机读取 mihomo 运行时 YAML（或 UCI 回退）里的控制器密钥与端口，只连接 `127.0.0.1`；密钥与配置路径不会出现在任何 API 响应、日志、文档或仓库中，浏览器只调用 `carbon-api/openclash*`。
- `rsh.py` 使用 paramiko 的 `AutoAddPolicy`（首次连接自动信任主机密钥），内网实验环境方便，但如果你需要防范同网段中间人，请改为加载 `known_hosts` 并校验主机指纹。
- 部署脚本会在本地 `port/backup/<时间戳>/` 与路由器 `/tmp/carbon10086-backup/` 保存 `uhttpd` 与 `carbon` 配置。这两份配置**不含密码哈希**（LuCI 密码在 `/etc/shadow`，本脚本不读不写）；本地 `backup/` 仍已加入 `.gitignore`，不要手工提交。
- 日志、ARP 表、主机名等页面展示的属于局域网运行数据，不进入仓库。

### 11.6 已知安全边界

- 本方案没有对 `carbon10086.api` 做全局限速；局域网内拥有有效 root 会话的用户可无限调用（与 LuCI 本身权限模型一致）。OpenClash 延迟测试仅支持手动触发，服务端对整组测试限制 3 秒一次、单节点 1 秒一次；所有修改类 POST 仍要求有效的 root 会话与同源 CSRF 头。
- 不改变系统 `dropbear` / 防火墙已有规则；`/admin/system/admin` 页面本身是原厂 CBI 管理页面，密码修改等能力由固件原逻辑决定。
- `verify_carbon10086.py` 使用 HTTP Basic 之外的普通表单登录，测试凭据来自 `port/.env`，不会写进日志或仓库。

---

## 12. 许可证与第三方声明

### 12.1 本仓库的许可证

- 仓库根目录 [`LICENSE`](LICENSE) 为 **Apache License, Version 2.0**，与上游 [mrjoechen/luci-theme-carbon](https://github.com/mrjoechen/luci-theme-carbon) 完全一致，未做删改。
- 上游主题代码及其衍生部分继续适用上游的 Apache-2.0。
- `port/` 下由本项目编写的代码与文档（wrapper、`carbon10086.*` 模块、私有视图/样式/脚本、部署与验证工具、`PORTING*.md`、`port/README.md`）同样以 **Apache-2.0** 授权发布，Copyright 2026 h910056902 and contributors。
- 仓库根目录 [`NOTICE`](NOTICE) 按 Apache-2.0 第 4(d) 条给出署名与修改声明，并列出第三方/固件衍生文件与**未随仓库分发**的固件资源。

### 12.2 文件来源与权利归属

| 类别 | 代表文件 | 权利与许可 |
| --- | --- | --- |
| 上游主题（仓库根目录 `htdocs/`、`root/`、`ucode/` 等） | `carbon.css`、`carbon.js`、`topology.js`、`brands.js`、`i18n/*`、`root/usr/share/carbon/*`、`ucode/*` | 上游 mrjoechen/luci-theme-carbon 及贡献者，Apache-2.0；`brands.js` 的品牌图形来自 Simple Icons（CC0 1.0） |
| 实例内固定的上游快照（18 个文件） | `port/instance/www/luci-static/carbon/{brands.js,carbon.css,carbon.js,logo.svg,topology.js,i18n/*}`、`usr/share/carbon/version` | 同上，原样复制以固定已验证的运行时版本；其中 `carbon.js` 有 1 处本地补丁（简洁菜单增加 iStore 入口），`version` 升为 `1.2.6-r2` |
| 本项目原创（67 个文件中的大部分） | `usr/lib/lua/carbon10086/{api,data,json,logs,ocspeed,openclash,topology,util,wireless}.lua`、`www/index.html`、`www/cgi-bin/luci`、`view/carbon/*`、`view/themes/carbon/*`、`view/sysauth.htm`、`view/admin_status/{load,bandwidth,wireless,syslog,dmesg,routes,index}.htm`、`view/admin_network/{wifi_overview,wifi_status}.htm`、`view/indexer.htm`、`view/nradio_plugin/confirm_submit.htm`、全部 `carbon/*.css|js`（`firewall.css`、`hosts.*`、`logview.*`、`procmgr.css`、`wireless.*`、`realtime-embed.js`、`carbon-luci.js`、`carbon-10086.css`、`openclash-earth.*`、`openclash-carbon.css`、`istore-carbon.css`、`openclash-earth/{regions.js,openclash-earth-globe.js}`、`i18n/carbon10086-zh-cn.js`） | 本项目，Apache-2.0；其中 `load` / `bandwidth` / `wireless` / `iptables` 等部分页面基于 OpenWrt LuCI 原视图改写，文件头保留了原版权与 Apache-2.0 声明 |
| 离线内置的第三方库/数据（地球选节点） | `carbon/openclash-earth/vendor/{d3-array.min.js,d3-geo.min.js,topojson-client.min.js}` + 许可文件、`carbon/openclash-earth/world-110m.json` + `vendor/world-atlas.LICENSE.txt` | 未修改的第三方文件，不属于 Apache-2.0：d3-array / d3-geo / topojson-client 为 ISC 许可（d3-geo 打包内含 MIT 的 GeographicLib 声明），world-atlas TopoJSON 源自公有领域 Natural Earth 数据；详见 `NOTICE` 与各文件旁的许可副本 |
| 由上游移植 | `usr/lib/lua/carbon10086/names.lua`、`settings.lua` | 分别移植自上游 `luci.carbon_names` / `luci.carbon_update`（rpcd ucode），Apache-2.0，文件头已注明来源 |
| OpenWrt LuCI 衍生 | `view/admin_status/{load,bandwidth,wireless,iptables,index}.htm`、`view/cbi/wireless_modefreq.htm`、`view/admin_network/*`、`view/nradio_plugin/confirm_submit.htm` 等 | 原版权归 OpenWrt / LuCI 作者（文件头保留 `Copyright 2008 Steven Barth`、`Copyright 2008-2015 Jo-Philipp Wich`、`Copyright 2010 Jo-Philipp Wich` 等 Apache-2.0 声明） |
| 固件厂商页面改写（**非** Apache-2.0 独有） | `view/admin_status/kp_procmgr.htm`（istore-ui 进程管理页）、`view/admin_status/iptables.htm`（仅 1 行样式引用改动）、`view/nradio_wifi/{template,wifi_advance,wifi_underline}.htm`、`model/cbi/admin_network/wifi.lua`（原厂 Wi-Fi 模型，仅 4 行 WEP 槽位修复） | 原权利归 NRadio / iStoreOS 固件及其作者；本项目仅做兼容/样式适配，改动部分同样以 Apache-2.0 贡献，但这些文件离开该固件无独立用途。详见 `NOTICE` 的 “Firmware-derived files” 与 “Firmware assets NOT redistributed” |
| **未分发**的原厂固件资源（由 `sync_shared.py` 从用户设备同步） | `/www/luci-static/{istore-ui,nradio,resources}/**`（含 OpenClash 资源、LuCI 资源）、`themes/nradio/{header,header_simple,footer,footer_simple}.htm`、原厂 `/usr/lib/lua/luci/view/sysauth.htm`（存为 `themes/nradio/sysauth.htm`）、设备上安装 iStore 后的 `/www/luci-static/istore/**` 与 `/usr/lib/lua/luci/{controller/store.lua,view/store/main.htm}`（实例仅以软链接共享，不复制） | 不随本仓库分发，不属于本项目 Apache-2.0 授权范围；各资源版权归原项目/厂商所有（例如 LuCI 资源为 Apache-2.0，OpenClash 资源归其作者，iStore/NRadio 资源归厂商） |

### 12.3 再分发建议

如果你基于本仓库再发布（Fork、镜像、打包进固件）：

1. 保留根目录 `LICENSE` 与 `NOTICE`，并在 README 显著位置说明这是对上游 `mrjoechen/luci-theme-carbon` 的修改版；
2. 不要删除源码文件头部已有的版权/许可声明；
3. 不要把自己从设备上同步出的 `port/shared/`、厂商专有页面与闭源组件一并公开发布；
4. 不要使用上游作者、NRadio、iStoreOS、OpenWrt、OpenClash 的名称或商标暗示背书；
5. 修改后的文件按 Apache-2.0 第 4(b) 条带有显著的修改说明（本项目在 `NOTICE` 中集中列出）。

> 本文档不构成法律意见；涉及厂商固件衍生文件的再分发请自行评估当地法律与原厂许可条款。若你是权利人并认为本仓库中某个文件的归属需要调整，请开 Issue 联系。

---

## 13. 附录：API 与工具速查

### 13.1 JSON API（前缀 `/cgi-bin/luci/carbon-api/`）

所有端点要求有效的 `carbon10086_sysauth` 会话（否则 403）。GET 无副作用；POST 需同源 `Origin` / `Referer` 或 `X-Requested-With: XMLHttpRequest`，请求体为 JSON（`logo-upload` 除外，见下）。

**GET（23 个）**

| 端点 | 参数 | 说明 |
| --- | --- | --- |
| `board` | — | 设备基础信息：主机名、型号、固件/内核版本、运行时间等（部署探活也用它） |
| `info` | — | 内存、负载、运行时间等系统信息 |
| `cpu-stat` | — | 原始 `/proc/stat` 文本，实时负载页计算每核占用 |
| `interfaces` | — | 网络接口概览 |
| `all-devices` | — | 所有网络设备汇总（仪表盘/实时页使用） |
| `dev-stats` | `dev=<接口>`，可选 `alt=<备用接口>` | 指定接口的实时收发字节/包数、速率 |
| `net-devices` | — | 网络设备列表（名称、类型、状态） |
| `topology-wired` | — | 有线拓扑（桥、邻居、接口） |
| `topology-routes` | — | 路由表结构（拓扑页使用） |
| `leases` | — | DHCP 租约列表 |
| `wireless` | — | 无线 Radio / SSID / 信道 / 状态 |
| `host-hints` | — | 主机名提示（租约、邻居、ARP 汇总） |
| `device-names` | — | 自定义设备名与类型列表 |
| `stations` | `devs=<接口1,接口2>` | 指定无线接口的在线客户端 |
| `neighbors` | — | ARP / 邻居表 |
| `conntrack` | — | 连接跟踪统计与条目 |
| `temperatures` | — | 温度传感器读数 |
| `languages` | — | 可用语言、当前语言 |
| `settings` | — | Carbon 设置状态（默认首页、宽度、仪表盘、精简菜单、主题、Logo） |
| `logs` | `src=messages\|secure\|cron\|kernel`、`lines=100..2000` | 日志行与元信息；`src` 非法回退 `messages` |
| `openclash` | 可选 `fresh=1` | 归一化的 OpenClash/mihomo 摘要：`{ok, ts, running, mode, groups:[{name,type,now,selectable,all}], nodes:{name:{type,alive,delay,history}}, marks, ods}`；短时缓存（`fresh=1` 跳过缓存）；附带只读收藏/屏蔽标记与 `ocspeed` 延迟兜底（API 延迟优先）；`selectable` 对可手动选择的类型（Selector / URLTest / Fallback）为 true；`adv` 返回 `{proxy_mode, en_mode, base_mode, tun, tun_mix, stack_type, china_ip_route, router_self_proxy, enable_udp_proxy, disable_udp_quic, ipv6_enable}`；不包含密钥/配置路径 |
| `ocspeed` | — | 自动测速按钮用的轻量状态：`{ok, busy, phase, msg, pct, enabled, interval, group, last_run, status_ts, duration, switched, status_now}`；其中 `enabled/interval/group` 镜像 ocspeed 页面的自动测速设置；只读本地文件，不返回日志/配置 |
| `ocspeed-media` | — | 基于本地 `sites.json`、`nodes.json` 与 `/tmp/ocspeed/gdelay_*.json` 的流媒体/AI 可达性摘要（`≥4900 ms` 视为超时）：`{ok, ready, ts, group, nodes, sites:[{name,cat,host,full,pool,avail,timeout,best,top,ts}], rows:[{n,t,d,fav,block,cur,v,ai,med}], gemini}`；站点只含 `host`，`gemini` 只暴露 `{ok,delay,ts}` |

**POST（16 个）**

| 端点 | 请求体 | 说明 |
| --- | --- | --- |
| `logo-upload` | 二进制图片（≤ 256 KB） | 上传 Logo；支持 PNG / JPEG / GIF / WebP / SVG，SVG 做安全校验；返回 `{ok, logo}` 或 `{ok:false, error}` |
| `logo-reset` | `{}` | 删除自定义 Logo，恢复默认 |
| `language-set` | `{"lang":"zh_cn"}` | 设置界面语言（写入 `luci.main.lang`，属全局设置） |
| `dashboard-set` | `{action:"set", hero, sections, monitor, tiles, details, topology}` | 保存仪表盘布局；字段使用白名单 token |
| `dashboard-reset` | `{}`（或 `{action:"reset"}`） | 恢复默认仪表盘布局 |
| `simple-menu-set` | `{action:"set", common:"...", system:"..."}` | 保存精简菜单 |
| `simple-menu-reset` | `{}`（或 `{action:"reset"}`） | 恢复默认精简菜单 |
| `device-name-set` | `{mac, name, type}` | 新增/修改设备自定义名称；`name` 为空表示恢复自动 |
| `device-names-reset` | `{}` | 清空所有自定义设备名 |
| `settings-set` | `{default_home?: bool, content_width?: "standard"\|"full"}` | 保存常规设置 |
| `openclash-select` | `{group, name}` | 将 `group` 手动切换到 `name`：Selector / URLTest / Fallback 均支持（URLTest/Fallback 通过 mihomo `PUT /proxies/<group>` 写入固定选择），其余分组类型返回 `readonly_group`；被屏蔽节点不会被拒绝；校验 `bad_group`/`bad_node`；使摘要缓存失效 |
| `openclash-delay` | `{group}` 或 `{group, name}` | 手动测一次延迟（URL `http://www.gstatic.com/generate_204`，超时 5000 ms），支持整组或单节点；分组 3 秒 / 节点 1 秒限频；节点不可用时上游返回 503/408/504，此处归一化为 `{ok:true, delays:{}}`；所有节点均可测速，包括被屏蔽节点 |
| `openclash-service` | `{op}` 或 `{action}`（`start`/`stop`） | 后台启停 OpenClash 服务，并通过摘要接口轮询状态 |
| `openclash-advanced` | `{proxy_mode, tun, china_ip_route, router_self_proxy, enable_udp_proxy, disable_udp_quic, ipv6_enable}` 的任意子集（均可选） | 白名单写入 OpenClash 设置。`proxy_mode`（`rule`/`global`/`direct`）写入 UCI 并通过 mihomo `PATCH /configs` 立即生效；其余字段（`tun` 布尔 → `en_mode` 的 `-tun` 模式并在未设置时写入 `stack_type=mixed`；`china_ip_route` 为 `0`/`1`/`2`；开关为 `1`/`0`）一起提交，启用状态下后台执行固定初始化脚本重启 OpenClash；返回 `{ok, changed, restarting, live, proxy_mode, adv}`；非法值返回 `bad_request`，自动测速进行中返回 `busy`，短时间重复重启返回 `rate_limited` |
| `ocspeed-run` | `{}` | 后台执行一次完整的 `speedswitch.sh run`（固定脚本路径，不拼接用户输入；与 ocspeed 页面“测速并切换”按钮同一入口）；运行中返回 `{ok:false, busy:true, error:"busy"}`，短时间重复启动受限频，脚本缺失返回 `{ok:false, error:"unavailable"}` |
| `ocspeed-auto` | `{"enabled":bool}` | 通过 `speedswitch.sh enable` / `disable` 开启或关闭定时自动测速（与 ocspeed 页面“自动测速”开关共用同一 UCI `ocspeed.main.enabled` 与 cron 行）；返回最新的 `ocspeed` 状态（`ok:true`、`enabled`、`interval`、`group` 等），脚本缺失返回 `{ok:false, error:"unavailable"}` |

**错误格式**：`{"error":"denied"}`（403）、`{"error":"not_found"}`（404）、`{"error":"method_not_allowed"}`（405）、`{"error":"invalid_json"}` / `{"error":"too_large"}`（400/413）、`{"error":"internal"}`（500）。业务校验错误以 HTTP 200 + `{"ok":false,"error":"..."}` 返回（如 `logo_unsafe`、`invalid_type`）。

### 13.2 工具脚本速查

| 脚本 | 作用 | 常用参数 / 环境变量 |
| --- | --- | --- |
| `port/portcfg.py` | 统一配置读取（环境变量 > `port/.env` > 默认值） | 无命令行 |
| `port/rsh.py` | paramiko 封装：`connect` / `run` / `run_bytes` / `upload` | 通过 `portcfg` 读取 `CARBON_HOST` 等 |
| `port/sync_shared.py` | 从路由器（或本地 rootfs）同步原厂资源到 `port/shared/` | `--from-root DIR`、`--print` |
| `port/instance_tree.py` | 合并 `instance/` + `shared/`、校验完整性、构建 tar | `--list`、`--extract DIR [--force]` |
| `port/preflight.py` | 上传合并树到 `/tmp/c10086pf` 做 Lua / 模板 / 模块预检并清理 | 无 |
| `port/deploy_carbon10086.py` | 备份、上传解包、写入 `uhttpd.carbon10086`、重载、探活 | `CARBON_REMOTE_ROOT`、`CARBON_LISTEN_HTTP` |
| `port/rollback_carbon10086.py` | 从 `/tmp/carbon10086-backup` 恢复 `uhttpd` / `carbon` 并重载 | 无 |
| `port/verify_carbon10086.py` | 端到端回归（参考设备 205 项） | `CARBON_HTTP_HOST`、`CARBON_HTTP_PORT`、`CARBON_LUCI_USER/PASSWORD` |
| `port/audit_carbon10086.py` | 遍历可见菜单页面与页面引用的静态资源，统计失败 / 坏链 | 同上 |

### 13.3 一键命令（仓库根目录）

```bash
python port/sync_shared.py          # 首次：同步原厂资源（只读）
python port/instance_tree.py        # 校验 306 文件完整
python port/preflight.py            # /tmp 预检
python port/deploy_carbon10086.py   # 部署到 10086
python port/audit_carbon10086.py    # 页面 / 资源巡检
python port/verify_carbon10086.py   # 端到端回归
python port/rollback_carbon10086.py # 需要时回滚
```

---

*文档版本：2027-01-01 · 适用仓库提交：`h910056902/luci-theme-carbon` `main`（基于上游 `a43fe4d`，实例快照 `987f016`）。*
