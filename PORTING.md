# Carbon 10086 Port — Adaptation, Deployment and Development Guide

This repository is a modified fork of [mrjoechen/luci-theme-carbon](https://github.com/mrjoechen/luci-theme-carbon). While keeping the complete upstream theme, it adds a **`port/` layer** that runs Carbon as an **isolated LuCI instance** on NRadio HC-WT9500 firmware: a dedicated `uhttpd` section listens on port 10086, the stock LuCI instances on ports 80 and 8080 stay untouched, and no runtime symlinks are used.

- Upstream base of the repository: `main` (`a43fe4d`, `v1.2.6-2`)
- Upstream runtime snapshot pinned inside the instance: `v1.2.6-1-g987f016` (the deployed and verified version)
- Reference device: NRadio HC-WT9500 (`nradio.in`), OpenWrt 25.12-SNAPSHOT, LuCI Master `26.323.35969~aed35fe` (Lua LuCI)
- Document date: 2026-12-31

> Just want to install Carbon on a normal OpenWrt router? Follow the upstream [README.md](README.md) instead. This guide only covers the `port/` isolated-instance solution added by this fork.

**Languages:** [简体中文](PORTING.zh-CN.md) · English

## Contents

1. [What this fork changes](#1-what-this-fork-changes)
2. [Architecture and request flow](#2-architecture-and-request-flow)
3. [Repository and instance layout](#3-repository-and-instance-layout)
4. [Requirements and firmware dependencies](#4-requirements-and-firmware-dependencies)
5. [Quick start: configure and deploy](#5-quick-start-configure-and-deploy)
6. [Configuration reference](#6-configuration-reference)
7. [Rollback and uninstall](#7-rollback-and-uninstall)
8. [Adapting to another router or firmware](#8-adapting-to-another-router-or-firmware)
9. [Development guide](#9-development-guide)
10. [Verification, testing and troubleshooting](#10-verification-testing-and-troubleshooting)
11. [Security notes](#11-security-notes)
12. [License and third-party notices](#12-license-and-third-party-notices)
13. [Appendix: API and tools reference](#13-appendix-api-and-tools-reference)

---

## 1. What this fork changes

### 1.1 Relationship to upstream luci-theme-carbon (this repository is based on Carbon)

This repository is **not a theme written from scratch**. It is a modified fork of [mrjoechen/luci-theme-carbon](https://github.com/mrjoechen/luci-theme-carbon) ("upstream Carbon"), a complete, independently installable Apache-2.0 OpenWrt LuCI theme. The fork keeps **all upstream source code untouched at the repository root** and adds a `port/` layer beside it that runs Carbon as an isolated LuCI instance (port 10086) on NRadio HC-WT9500 firmware.

**a. The two upstream versions involved**

| Object | Upstream identifier | Upstream commit | Location in this repo | Notes |
| --- | --- | --- | --- | --- |
| Repository root (upstream theme source) | `v1.2.6-2-ga43fe4d` (2 commits after `v1.2.6`) | `a43fe4d` | `htdocs/`, `root/`, `ucode/`, `scripts/`, `tests/`, … at the root | Tracks upstream `main`; **zero changes except the fork notice in the two READMEs**; upstream `Makefile`, build scripts, tests and installer still work as-is |
| Pinned instance runtime snapshot | `v1.2.6-1-g987f016` + local patch (`1.2.6-r2`) | `987f016` | `port/instance/www/luci-static/carbon/**` and `port/instance/usr/share/carbon/version` (`1.2.6-r2`) | Runtime starts from the upstream `987f016` snapshot; locally only `carbon.js` adds the iStore entry to the simple menu (`store/pages`) and `version` is bumped to `1.2.6-r2` to refresh caches — every other file is still byte-identical to upstream |

> Why not use the latest root version inside the instance? Upstream `987f016..a43fe4d` only changed `carbon.js`, `topology.js` (route-filtering fix) and their tests. The instance pins the deployed-and-verified runtime so upstream updates cannot change live behaviour before re-verification. To adopt newer upstream files, follow [8.4](#84-following-upstream).

**b. Which parts of upstream Carbon are reused**

- **Frontend theme assets**: `carbon.css`, `carbon.js`, `topology.js`, `brands.js`, `logo.svg`, `i18n/{de,es,fr,it,ja,ko,pt-br,ru,tr,vi,zh-cn,zh-tw}.js` are loaded by the private shells `themes/carbon/{header,footer}.htm` with `mediaurlbase` fixed to `/luci-static/carbon`; with `theme.name=nradio` the instance switches to the stock NRadio theme and does not load Carbon.
- **Settings model and naming**: UCI sections/fields `home` / `layout` / `theme` / `dashboard` / `simple_menu` / `device` follow upstream Carbon's design; upstream rpcd modules `luci.carbon_names` and `luci.carbon_update` were ported to Lua (`carbon10086/names.lua`, `carbon10086/settings.lua`) for the Lua LuCI instance.
- **Interaction and i18n**: upstream `carbon.js` `data-t` text substitution, light/dark switching and sidebar/topbar behaviour are reused unchanged; port-specific strings are appended in `i18n/carbon10086-zh-cn.js` without touching upstream `i18n/*.js`.
- **Build and packaging**: the root keeps upstream's OpenWrt package build (`Makefile`, `root/`, `ucode/`, `scripts/build-css.py`, `scripts/gen-i18n.py`, `tests/`), so normal OpenWrt users can still install upstream via its README `carbon-install.sh` / opkg / apk; the 10086 instance does not depend on those packages and uses the pinned snapshot directly.

**c. Complete list of changes relative to upstream**

| Kind | Files | Notes |
| --- | --- | --- |
| Modified | `README.md`, `README.zh-CN.md` | 4-line fork notice added to each (links to `PORTING*.md`, `NOTICE`, `LICENSE`); rest of the text unchanged |
| Added (root) | `NOTICE`, `PORTING.zh-CN.md`, `PORTING.md` | License attribution/modification statement and bilingual adaptation guide |
| Added (`port/`) | `port/*.py` (9 tools), `port/README.md`, `port/.env.example`, `port/.gitignore`, `port/.gitattributes` | Config loader, SSH helper, stock asset sync, tree assembly, preflight, deploy, rollback, audit, end-to-end verify |
| Added (`port/instance/`) | 85 files | 67 project-authored/adapted overlay files + 18 pinned upstream files (17 Carbon runtime files + `version`) |
| Untouched | Upstream `LICENSE`, `htdocs/**`, `root/**`, `ucode/**`, `scripts/**`, `tests/**`, `Makefile`, `package.json`, `po/**`, … | `git diff` against upstream `a43fe4d` only shows README / NOTICE / PORTING / port |

**d. What is explicitly NOT upstream Carbon**

- The private wrapper, `carbon10086.*` modules, private views/CBI models, private CSS/JS, tooling and docs under `port/` are new in this project.
- Some instance pages are adapted from **OpenWrt LuCI** or **NRadio / iStoreOS firmware** (`kp_procmgr.htm`, `nradio_wifi/*`, `admin_network/wifi.lua`, …); see [section 12](#12-license-and-third-party-notices) and `NOTICE`. They are not upstream Carbon either.
- Stock firmware static assets are not redistributed here (`sync_shared.py` copies them from the user's own device).

**e. How to verify this yourself**

```bash
# Extra commits this fork adds on top of upstream/main
git log --oneline upstream/main..main

# Against upstream root sources, only READMEs are modified (plus NOTICE / PORTING / port added)
git diff --name-status upstream/main..main -- . ':!port'

# LICENSE is identical to upstream (empty output)
git diff upstream/main main -- LICENSE

# Pinned Carbon snapshot vs upstream 987f016: only carbon.js shows a DIFF
# (local iStore simple-menu entry); every other file must match byte-for-byte.
for f in $(git ls-tree -r --name-only 987f016 htdocs/luci-static/carbon); do
  rel="port/instance/www/luci-static/carbon/${f#htdocs/luci-static/carbon/}"
  cmp <(git show 987f016:$f) <(git show HEAD:$rel) || echo "DIFF $f"
done
# version is intentionally bumped to 1.2.6-r2 (local patch), so this line shows the diff
cmp <(git show 987f016:root/usr/share/carbon/version) <(git show HEAD:port/instance/usr/share/carbon/version) || true
```

(`upstream` points to `https://github.com/mrjoechen/luci-theme-carbon.git`; `origin` points to this fork, `https://github.com/h910056902/luci-theme-carbon.git`.)

### 1.2 Design

A stock Carbon install replaces the system theme and affects the whole of LuCI. This port does the opposite: **the firmware's own LuCI stays untouched** (the NRadio pages on port 80 and the iStoreOS-style LuCI on 8080 keep working), while a separate instance directory plus a separate `uhttpd` section provides a second, "Carbon-only" LuCI:

- Private document root and private `uhttpd` section (`uhttpd.carbon10086`, listening on `0.0.0.0:10086`)
- Private CGI wrapper (`<instance>/www/cgi-bin/luci`) that shares the system Lua LuCI controllers/models but takes over pages through **private view/CBI-model overlays with fallback**
- Private login cookie name `carbon10086_sysauth` (isolated from the main LuCI `sysauth`, so logins do not clash)
- Private menu tree, home dashboard and theme settings; the instance can switch itself between Carbon and the stock NRadio theme (`carbon.theme.name`) for comparison without touching the main LuCI theme
- All enhancements apply only to the port-10086 instance

### 1.3 Feature list

| Module | Path | Description |
| --- | --- | --- |
| Private wrapper | `/cgi-bin/luci` (inside the instance) | Private docroot; theme switch (`carbon` ↔ `nradio`); private view overlay; private CBI model overlay; menu tree rewrite; cookie rename; `carbon-api` JSON entry; automatic bytecode/index cache invalidation |
| Private JSON API | `/cgi-bin/luci/carbon-api/*` | 23 GET + 16 POST endpoints used by the dashboard, logs, realtime pages, settings and the OpenClash Earth/streaming dashboard; session check + `Origin/Referer` CSRF check; see [Appendix](#13-appendix-api-and-tools-reference) |
| Private Lua modules | `<instance>/usr/lib/lua/carbon10086/*.lua` | `api` `data` `json` `logs` `names` `ocspeed` `openclash` `settings` `topology` `util` `wireless`; `names` and `settings` are ported from upstream rpcd ucode to Lua, `openclash` is a local mihomo controller client, `ocspeed` is a read-only status/media summary plus a guarded launcher for the existing `speedswitch.sh run` entry point, the rest are new |
| Theme shells | `themes/carbon/{header,header_simple,footer,footer_simple}.htm` | Wire upstream `carbon.css` / `carbon.js` / private `carbon-luci.js` / `carbon-10086.css` into Lua LuCI pages |
| Login page | `view/sysauth.htm` | Carbon login card; in NRadio theme mode the stock login page is used |
| Dashboard overview | `/admin/status/overview` → `admin_status/index.htm` | Carbon overview: hero, status cards, topology, device list, data from `carbon-api` |
| Realtime load | `/admin/status/realtime/load` → `admin_status/load.htm` | 3D trend stage, KPI cards, per-core CPU, system status panel |
| Realtime wireless | `/admin/status/realtime/wireless` → `admin_status/wireless.htm` | Real `iwinfo` data instead of synthetic noise values |
| Realtime bandwidth | `/admin/status/realtime/bandwidth` → `admin_status/bandwidth.htm` | Defaults to `br-lan`; keeps the stock `/bandwidth_status/<dev>` endpoint |
| System / kernel log | `/admin/status/syslog`, `/admin/status/dmesg` → `carbon/logview.htm` | Unified log viewer reading rsyslog files (`/var/log/messages`, `secure`, `cron` and rotations) plus `dmesg`; no `logread` needed |
| Routes / ARP / neighbours | `/admin/status/routes` → `admin_status/routes.htm` | Searchable Carbon route table using the `luci.ip` data source |
| Firewall | `/admin/status/iptables` → `admin_status/iptables.htm` + `carbon/firewall.css` | Keeps the OpenWrt LuCI rule parsing; scoped Carbon styling |
| Process manager | `/admin/status/procmgr` → `admin_status/kp_procmgr.htm` + `carbon/procmgr.css` | Process snapshot, installed plugins, memory details and cache drop; legacy `/status/processes` 302-redirects here |
| Wireless config | `/admin/network/wireless` (incl. `radio0.network1` aliases) | Reuses the vendor `nradio_wifi/devcfg` CBI model rendered in Carbon style; legacy overview kept as hidden `luci_overview`; `wireless.css` / `wireless.js` add hero, width/channel linkage, dirty hint, bottom action bar and mobile layout |
| Hostnames | `/admin/network/hosts` | Enhancement of the stock CBI `dhcp.domain` table: hero, count chip, neighbour-device dropdown, empty state, dirty hint, sticky action bar; **add/edit/validate/POST semantics stay CBI's** |
| Diagnostics | `/admin/network/diagnostics` → `carbon/diagnostics.htm` | The firmware lacks the matching CBI model, so this private page handles ping / DNS / traceroute with session-token checks |
| Carbon settings | `/admin/system/carbon-update` → `carbon/settings.htm` | UI language, dashboard layout, simple menu, default home, content width, logo upload/reset, version info |
| Theme switch | `/admin/system/carbon-theme` → `carbon/theme.htm` | Switch this instance between Carbon and stock NRadio (writes `theme.name` in `/etc/config/carbon`) |
| Crontab | `/admin/system/crontab` | Private localized `admin_system/crontab.lua`; save logic unchanged |
| OpenClash Earth workbench + page skin | `/admin/services/openclash` → `carbon/openclash-earth.{css,js}` + `carbon/openclash-earth/**` + `carbon/openclash-carbon.css` + `carbon10086/openclash.lua` + `carbon10086/ocspeed.lua` | Injected as a single full-width card at the top of every OpenClash page (vendor page files untouched; vendor chrome hidden only on this instance through `body.oce-simplified`): header with title, “Connected” pill, OpenClash master switch, one “Auto test” button (runs the same `speedswitch.sh run` entry point as the ocspeed page through `ocspeed-run`, shows live progress, locks node/group test and switch actions while busy) and an overflow menu (scheduled auto-test switch, Earth auto-rotate switch, collapse/expand, refresh); runs started from the ocspeed page button or its cron are reflected on the button/progress and finish with the same result notice. The rail's last-auto-test card also shows the ocspeed page “自动测速” scheduled state (every N minutes, target group) and toggles it through `ocspeed-auto` (`speedswitch.sh enable|disable`). While a group test or auto test runs, the globe plays a soft layered scan (feathered aurora-like sweep with radial rim fade, slow sonar rings from the current exit, gentle hit glows on swept markers, phase colour shift blue → teal → violet and a converge at 90%); the scan pauses auto-rotate and fades out when finished. When the exit node changes (auto test, manual switch or undo) the card animates the arrival: the globe eases to the new region (or nudges zoom when it is the same region), paints a green double ripple with a bouncing “已连接” pill, and flashes the current-exit card, connection pill and open drawer block, with a drawer region auto-expand; all motion is skipped or reduced under `prefers-reduced-motion`. Three tabs: “Earth node picker”, “Streaming unlock” and “Advanced”. The streaming/AI tiles, AI panel headers and matrix column headers use inline vector brand marks (offline; sources in `NOTICE`). The Advanced tab edits key OpenClash settings: proxy mode (Rule/Global/Direct — applied live through the local mihomo API and persisted to UCI), TUN mode (switches `en_mode` to the matching `-tun` mode with TUN stack `mixed`), China IP route (off / bypass mainland / bypass overseas), router-self proxy, UDP proxy, QUIC block and IPv6 proxy; restart-needed changes are written to UCI together, OpenClash is restarted in the background and the page polls the fresh summary with an applying overlay until the service recovers (rejected while an auto test is running). Earth page: offline Canvas 2D globe with region clusters, connected markers, auto-rotate with drag inertia and zoom/flight (auto-rotate toggle in the overflow menu), right rail (current exit, 4-stat grid, last auto-test + scheduled auto-test toggle) and a sliding node drawer with region accordion, latency test and manual switching in Selector, URLTest and Fallback groups (other group types stay read-only; ocspeed block marks are advisory only — blocked nodes can still be switched and tested manually; favourite/block badges stay read-only). Media page: per-site reachability tiles for streaming and AI services (best latency, available/pool, timeout count, top-3, Gemini live badge), ranked AI latency bars, and a full-screen node × service latency matrix with sticky header/name column, heat legend and current/favourite/blocked markers; honest note that latency is reachability, not region-unlock proof. Reads local `ocspeed` JSON files only; light/dark, zh/en, desktop/mobile; mihomo API secret never leaves the router; bundled d3-array/d3-geo/topojson-client/Natural Earth data (see `NOTICE`). `openclash-carbon.css` (scoped to `admin-services-openclash*`, excluding `/ocspeed`) skins remaining OpenClash forms/tables/editor/log pages; `/ocspeed` itself is untouched |
| iStore app store | `/admin/store/*` (registered by `luci-app-store` once iStore is installed) → `carbon/istore-carbon.css` + 3 instance symlinks | The 10086 instance reuses the iStore installed on the device: `controller/store.lua` and `view/store/main.htm` load from the global Lua tree; `/www/luci-static/istore` and `resources/{tasks,xterm}` are shared into the private docroot by symlink (skipped when iStore is absent); `istore-carbon.css` loads only on `admin/store`, quiets the version link beside the title, gives app cards Carbon's surface, and at ≤640px hides the tag row under the icon, shrinks the icon column and lets titles wrap; the simple menu adds an iStore entry after Overview by default |
| System / admin | `/admin/system/system`, `/admin/system/admin`, `/admin/system/flash` | Stock CBI pages; duplicate `reset` / `argon-config` hidden, `admin` injected (password / SSH) and `flash` aliased to `flashops` |

### 1.4 Isolation principles

- **Never modify** existing sections in `/etc/config/uhttpd`; only add `uhttpd.carbon10086`. `/etc/config/wireless`, `/etc/config/dhcp` etc. are only changed by normal page usage (saving settings).
- Every file lives under the instance directory `/overlay/nradio-apps/openwrt-luci-carbon/`, plus `/etc/config/carbon` and `/etc/config/uhttpd`; the instance contains only 3 symlinks (`www/luci-static/istore`, `www/luci-static/resources/{tasks,xterm}`), all pointing at iStore assets installed on the device (no third-party files copied).
- Rolling back only restores those two configs and stops the instance section; the stock LuCI is unaffected (see [Rollback](#7-rollback-and-uninstall)).

---

## 2. Architecture and request flow

```
Browser  http://<router>:10086/cgi-bin/luci/<path>
   │
   ▼
uhttpd section carbon10086  (home=<instance>/www, cgi_prefix=/cgi-bin)
   │  static: <instance>/www/luci-static/** (carbon / nradio / istore-ui / resources)
   ▼
<instance>/www/cgi-bin/luci   ← private wrapper (Lua)
   ├─ records instance root in luci.config.main.carbon10086_root
   ├─ reads /etc/config/carbon → theme.name (carbon | nradio)
   ├─ clears module bytecode cache / index cache when needed
   ├─ overlays luci.template.parser.parse: private view first, shared view fallback
   ├─ overlays luci.cbi.load: private CBI model first, shared model fallback
   ├─ overlays luci.dispatcher.createtree: menu tree rewrite in Carbon mode
   ├─ overlays luci.dispatcher.httpdispatch: cookie rename (carbon10086_sysauth ↔ sysauth)
   │    and fixes mediaurlbase for this instance
   ├─ /carbon-api/* goes straight to carbon10086.api and returns JSON
   └─ everything else goes to luci.sgi.cgi.run() → shared controllers/models + private views
```

Key points:

1. **Overlay with fallback**: `parser.parse()` first checks `<instance>/usr/lib/lua/luci/view/<name>` and falls back to the system `/usr/lib/lua/luci/view/`. `cbi.load()` does the same for relative model names. No need to copy all of LuCI or create symlinks.
2. **Theme isolation**: `dsp.httpdispatch` fixes `mediaurlbase` to `/luci-static/carbon` or `/luci-static/nradio`, so even shared controllers emit CSS/JS from this instance's own docroot.
3. **Two cookies**: the browser only sees `carbon10086_sysauth`; the wrapper maps it to the internal `sysauth` on every request and rewrites `Set-Cookie: sysauth=` back to `carbon10086_sysauth`. Ports 80/8080 and 10086 can be logged in simultaneously without interference.
4. **Cache invalidation**:
   - Bytecode cache: the wrapper keeps an `mtime:size` signature of `carbon10086/*.lua` and removes `/tmp/luci-modulecache/` entries prefixed `636172626F6E31303038362E` (uppercase hex of `carbon10086.`) when it changes.
   - Index cache: `dsp.indexcache = "/tmp/luci-indexcache-carbon10086"`; deleted whenever controllers / CBI models / menu definitions / private view directories are newer than the cache.
   - Manual fallback in [Troubleshooting](#10-verification-testing-and-troubleshooting).
5. **NRadio theme mode**: when `theme.name = nradio`, the original vendor menu tree is kept and only the `carbon-theme` switch entry is injected; private views are restricted to `indexer.htm`, `carbon/theme.htm` and `themes/nradio/*`; login uses the stock `themes/nradio/sysauth.htm` kept in the instance. Switching back to `carbon` restores every customization.

---

## 3. Repository and instance layout

### 3.1 Repository layout

```
luci-theme-carbon/
├── README.md / README.zh-CN.md   # upstream README + fork notice
├── LICENSE                       # Apache-2.0 (upstream original, unchanged)
├── NOTICE                        # modification statement, third-party & firmware-derived files
├── PORTING.md / PORTING.zh-CN.md # this guide (English / Chinese)
├── htdocs/ root/ ucode/ ...      # upstream theme sources (follow upstream main)
└── port/                         # ★ isolated-instance port layer (new in this fork, Apache-2.0)
    ├── instance/                 # tracked overlay (85 files)
    │   ├── www/cgi-bin/luci      # private wrapper (mode 0755)
    │   ├── www/luci-static/carbon/  # private assets + pinned upstream runtime files
    │   └── usr/lib/lua/          # carbon10086 modules, private views, private CBI models
    ├── shared/                   # stock firmware assets synced at runtime (git-ignored)
    ├── backup/                   # local config snapshots before each deploy (git-ignored)
    ├── .env / .env.example       # connection template / local values (.env is git-ignored)
    ├── portcfg.py                # env / port/.env loader
    ├── rsh.py                    # paramiko helper (remote commands are ASCII-only)
    ├── sync_shared.py            # pull stock assets from the router into shared/
    ├── instance_tree.py          # merge instance/ + shared/, validate, build tarball
    ├── preflight.py              # upload to /tmp only and run Lua/template/module checks
    ├── deploy_carbon10086.py     # backup + upload + uci section + reload + probe
    ├── rollback_carbon10086.py   # restore uhttpd / carbon from the backup
    ├── verify_carbon10086.py     # end-to-end verification (205 checks on the reference device)
    └── audit_carbon10086.py      # crawl menu pages and referenced static assets
```

> Runtime files (`port/.env`, `port/shared/`, `port/backup/`, `__pycache__/`) are excluded by `port/.gitignore`.

### 3.2 Deployed instance on the router

```
/overlay/nradio-apps/openwrt-luci-carbon/          # CARBON_REMOTE_ROOT (configurable)
├── www/
│   ├── cgi-bin/luci                               # wrapper (0755)
│   └── luci-static/
│       ├── carbon/                                # upstream theme files + private CSS/JS + custom/logo.*
│       ├── nradio/                                # stock assets (from shared/)
│       ├── istore-ui/                             # stock assets (from shared/)
│       └── resources/                             # LuCI / OpenClash resources (from shared/)
└── usr/
    ├── lib/lua/
    │   ├── carbon10086/*.lua                      # private modules
    │   └── luci/
    │       ├── model/cbi/...                      # private CBI models (2)
    │       └── view/...                           # private views (incl. themes/carbon, themes/nradio)
    └── share/carbon/version                       # 1.2.6-r2
```

### 3.3 Three file origins

| Origin | Location | In Git? | Notes |
| --- | --- | --- | --- |
| Project code + pinned upstream snapshot | `port/instance/` | Yes | 85 files = 67 project-authored/adapted + 18 upstream runtime files (17 under `www/luci-static/carbon` + `usr/share/carbon/version`); includes the bundled Earth picker libraries/data under `www/luci-static/carbon/openclash-earth/` (see `NOTICE`) |
| Unmodified stock firmware assets | `port/shared/` (run `sync_shared.py`) | No | 221 files: `istore-ui` 26, `nradio` 106, `resources` 84, NRadio theme views 4, stock login 1 (stored as `themes/nradio/sysauth.htm`) |
| Build output | — | — | 306 files uploaded after merge (junk such as `cbi.js.bak` skipped automatically) |

> The instance pins its own upstream snapshot (from `987f016`) because that is the runtime version actually deployed and verified; the repo root follows upstream `main`. To adopt later upstream fixes (e.g. the route filtering fix for `carbon.js` / `topology.js` in `a43fe4d`), copy the changed files from `htdocs/luci-static/carbon/` into `port/instance/www/luci-static/carbon/`, then run `preflight` → `deploy` → `verify`.

---

## 4. Requirements and firmware dependencies

### 4.1 Router side

| Item | Requirement / tested value | Notes |
| --- | --- | --- |
| Device / firmware | NRadio HC-WT9500, OpenWrt 25.12-SNAPSHOT (Lua LuCI with classic CBI pages) | Other NRadio or iStoreOS-style firmware should work after checking [section 8](#8-adapting-to-another-router-or-firmware) |
| SSH | root login; `uhttpd`, `uci`, `wget`, `tar`, `lua` available | All remote commands are ASCII / BusyBox compatible |
| Storage | `/overlay` writable, ~12 MB free recommended | Instance is ~6 MB; `/tmp` (tmpfs) must hold the ~6.5 MB tarball and preflight extraction |
| Port | 10086/tcp free | Any other port works (see 6.1); existing uhttpd sections are never modified |
| Lua LuCI runtime | `luci.cacheloader`, `luci.sgi.cgi`, `luci.template.parser`, `luci.model.uci`, `nixio` | Required by the wrapper and private modules |
| Stock components (read/referenced) | `luci.nradio`, `nradio_wifi/devcfg` CBI model, `iwinfo`, `/www/luci-static/{istore-ui,nradio,resources}`, NRadio theme views | Wireless is taken over only when the `devcfg` model exists; otherwise the stock wireless page is kept |
| Logging | `/var/log/messages`, `secure`, `cron` (rsyslog) or fallback to `dmesg` | Firmware has no `logread`; the log page reads files directly |
| System tools | `iw`, `iwinfo`, `ubus`, `ip` / routing table, `/proc`, `/sys` | Data sources for dashboard and realtime pages |

### 4.2 PC side

- Python 3.8+ (author tested Python 3.10 on Windows 10/11; Linux/macOS work the same)
- `paramiko`: `python -m pip install paramiko`
- Same LAN as the router; SSH reachable; `http://<router>:10086` reachable
- Optional: a modern browser (Chrome / Edge / Firefox / Safari) for visual checks; Git to clone

---
## 5. Quick start: configure and deploy

Run all commands from the repository root (`python` on Windows, `python3` on Linux/macOS).

### 5.1 Get the code

```bash
git clone https://github.com/h910056902/luci-theme-carbon.git
cd luci-theme-carbon
python -m pip install paramiko
```

### 5.2 Configure connection parameters

```bash
cp port/.env.example port/.env      # Windows: copy port\.env.example port\.env
```

Edit `port/.env` (environment variables with the same names also work and take precedence):

```ini
CARBON_HOST=192.168.1.1
CARBON_SSH_USER=root
CARBON_SSH_PASSWORD=your-router-root-password
# Optional; defaults: same host, port 10086, same credentials for LuCI
#CARBON_HTTP_PORT=10086
#CARBON_LUCI_USER=root
#CARBON_LUCI_PASSWORD=your-luci-password
```

> `port/.env` is ignored by `port/.gitignore` and never enters Git. Full variable table in [6.1](#61-portenv-environment-variables).

### 5.3 Sync stock firmware assets (once)

```bash
python port/sync_shared.py
```

The script pulls the following **unmodified stock firmware assets** read-only over SSH into `port/shared/` (git-ignored, not redistributed):

- `/www/luci-static/istore-ui/` (26 files)
- `/www/luci-static/nradio/` (106 files)
- `/www/luci-static/resources/` (84 files; `*.bak`, `*.broken*` and similar junk skipped automatically)
- `/usr/lib/lua/luci/view/themes/nradio/{header,header_simple,footer,footer_simple}.htm`
- `/usr/lib/lua/luci/view/sysauth.htm` → stored as `themes/nradio/sysauth.htm` (stock login used in NRadio theme mode)

Expected final output:

```
shared cache: 221 files in port/shared/
PASS shared assets ready (instance tree: 306 files)
```

Offline alternative from an unpacked firmware / rootfs copy:

```bash
python port/sync_shared.py --from-root /path/to/router-rootfs
```

### 5.4 Validate the instance tree

```bash
python port/instance_tree.py
```

Expect `instance files (overlay + pinned upstream): 82`, `shared files  : 221`, `total files   : 303`, `OK instance tree is complete`. If `port/shared` is incomplete, the output explains which stock assets are missing.

### 5.5 Preflight (no runtime changes on the router)

```bash
python port/preflight.py
```

Builds the exact same tarball as deployment (306 files, ~6.6 MB) in memory, uploads it to `/tmp/c10086pf/` on the router, runs these checks and cleans up:

- `loadfile` syntax check of all `.lua` files and the CGI wrapper (14 files)
- `luci.template.parser.parse` on every `.htm` template (31 files)
- `require` of the 11 `carbon10086.*` modules plus JSON encode/decode, device-name validation and language-list self-tests

Make sure the output contains no `LUA_FAIL`, `TPL FAIL` or `REQUIRE ... false`. Preflight only touches `/tmp`.

### 5.6 Deploy

```bash
python port/deploy_carbon10086.py
```

Steps performed:

1. **Backup**: on the first deployment the original `/etc/config/uhttpd` (and `/etc/config/carbon` if it existed) is copied to `/tmp/carbon10086-backup/` on the router; every deploy also stores `uhttpd`, optional `carbon` and `STATE` under local `port/backup/<timestamp>/`.
2. **Upload and extract**: the merged 302-file tree is uploaded as `/tmp/carbon10086.tar` and extracted into `CARBON_REMOTE_ROOT` (default `/overlay/nradio-apps/openwrt-luci-carbon`). Old private modules/views/static dirs are cleaned first; **`www/luci-static/carbon/custom/logo.*` is never overwritten** (`custom/logo.svg` is excluded while building the tarball).
3. **Write the uhttpd section**: creates/updates `uhttpd.carbon10086` (`enabled=1`, `listen_http=0.0.0.0:10086`, `home=<instance>/www`, `cgi_prefix=/cgi-bin`, `script_timeout=3600`, …) and commits `uhttpd`; existing sections are untouched.
4. **Reload and probe**: runs `/etc/init.d/uhttpd reload`, then `wget`s `http://127.0.0.1:<port>/cgi-bin/luci/carbon-api/board` locally and expects an `HTTP/` status line; if reload did not bind the port it automatically tries `restart` and probes again.
5. Prints `PASS deploy complete` on success.

### 5.7 Open the UI

Browse to `http://<router-ip>:10086/`; it redirects to the login page and after login to `/cgi-bin/luci/admin/status/overview` (Carbon overview). Use `Ctrl+F5` if stale CSS/JS is cached.

### 5.8 Verify

```bash
python port/audit_carbon10086.py       # read-only: crawl all visible menu pages and referenced assets
python port/verify_carbon10086.py      # end-to-end: login / API / settings / pages / theme / language / logout
```

- On the author's device, `audit_carbon10086.py` reports all 37 visible routes HTTP 200 and `bad assets: 0`.
- On the author's device, `verify_carbon10086.py` passes 205/205. Note:
  - It contains assertions specific to the reference device (hostname `nradio.in`, model `HC-WT9500`, LAN IP `192.168.66.1`, several client MACs / hostnames). Adjust them for other devices ([section 8](#8-adapting-to-another-router-or-firmware)).
  - It modifies and restores device names, dashboard/simple-menu layout, default home, content width, logo and language, and performs a Carbon ↔ NRadio theme round-trip. After the run `luci.main.lang` is reset to `auto` (browser language) by the cleanup. To pin Chinese again:

    ```bash
    ssh root@<router> "uci set luci.main.lang=zh_cn && uci commit luci"
    ```

    The hostname-page test also temporarily edits `/etc/config/dhcp`; run `uci revert dhcp` afterwards to discard any pending test change.

---

## 6. Configuration reference

### 6.1 `port/.env` environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `CARBON_HOST` | none (required) | Router address (SSH and HTTP) |
| `CARBON_SSH_PORT` | `22` | SSH port |
| `CARBON_SSH_USER` | `root` | SSH user |
| `CARBON_SSH_PASSWORD` | none (required) | SSH password |
| `CARBON_HTTP_HOST` | same as `CARBON_HOST` | Host used by HTTP checks |
| `CARBON_HTTP_PORT` | `10086` | Port used by HTTP checks |
| `CARBON_LUCI_USER` | same as `CARBON_SSH_USER` | LuCI login user |
| `CARBON_LUCI_PASSWORD` | same as `CARBON_SSH_PASSWORD` | LuCI login password |
| `CARBON_REMOTE_ROOT` | `/overlay/nradio-apps/openwrt-luci-carbon` | Instance root on the router |
| `CARBON_LISTEN_HTTP` | `0.0.0.0:10086` | `uhttpd.carbon10086.listen_http`; also determines the probe port |

### 6.2 Router `/etc/config/uhttpd` (section written by the deploy script)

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

- `rfc1918_filter '1'`: private-network sources only (same hardening as the firmware uhttpd sections).
- `script_timeout '3600'`: headroom for heavy pages (firewall rules, logs).
- Changing the port: set `CARBON_LISTEN_HTTP=0.0.0.0:<port>`, set `CARBON_HTTP_PORT=<port>` as well, then redeploy.

### 6.3 Router `/etc/config/carbon`

Maintained by the settings page / API / theme switch. Typical content:

```
config home 'home'
	option enabled '0'

config layout 'layout'
	option content_width 'standard'

config theme 'theme'
	option name 'carbon'

config device 'dev1'
	option mac 'AA:BB:CC:DD:EE:FF'
	option name 'Living room TV'
	option type 'tv'
```

| Section | Purpose |
| --- | --- |
| `home` | "Default home" toggle (`enabled` `1`/`0`) |
| `layout` | Content width: `standard` / `full` |
| `theme` | Active theme of this instance: `carbon` (default) or `nradio` (stock) |
| `dashboard` | Dashboard layout (`hero` `sections` `monitor` `tiles` `details` `topology`) saved by the settings API |
| `simple_menu` | Simple-menu configuration (`common` `system`) |
| `device` | Custom device names / types per MAC, maintained by dashboard device-name APIs |

Uploaded logos are stored at `<instance>/www/luci-static/carbon/custom/logo.<ext>` (max 256 KB, SVG validated) and survive redeployments.

### 6.4 Runtime caches and temporary files

| Path | Notes |
| --- | --- |
| `/tmp/luci-indexcache-carbon10086` | Menu index cache for this instance; deleted automatically when controllers / models / views change |
| `/tmp/luci-modulecache/636172626F6E31303038362E*` | Lua bytecode cache of `carbon10086.*`; cleared when source mtime/size changes |
| `/tmp/carbon10086-modcache.sig` | Module signature |
| `/tmp/carbon10086-backup/` | Pre-first-deploy `uhttpd` / `carbon` and `ORIGIN`; **tmpfs, lost on reboot** |
| `/tmp/c10086pf/`, `/tmp/carbon10086.tar` | Short-lived preflight / deployment files, removed afterwards |

---

## 7. Rollback and uninstall

### 7.1 One-command config rollback

```bash
python port/rollback_carbon10086.py
```

- Restores `/tmp/carbon10086-backup/uhttpd`; restores `/etc/config/carbon` if it existed before the first deploy, otherwise removes it;
- Clears instance caches, reloads `uhttpd` and probes the port to confirm it is closed (`SECTION_REMOVED`);
- Leaves the instance directory in place so you can redeploy at any time.

> `/tmp/carbon10086-backup` lives in tmpfs and **disappears on reboot**; the script then reports `MISSING_UHTTPD`. Use the manual rollback below, or copy `uhttpd` / `carbon` from local `port/backup/<timestamp>/` back to `/tmp/carbon10086-backup/` and rerun.

### 7.2 Manual full uninstall

```sh
# on the router over SSH
uci -q delete uhttpd.carbon10086 && uci commit uhttpd
rm -f /etc/config/carbon
rm -rf /overlay/nradio-apps/openwrt-luci-carbon
rm -f /tmp/luci-indexcache-carbon10086 /tmp/carbon10086-modcache.sig
rm -f /tmp/luci-modulecache/636172626F6E31303038362E*
rm -rf /tmp/carbon10086-backup /tmp/c10086pf /tmp/carbon10086.tar
/etc/init.d/uhttpd reload
```

Port 10086 is closed afterwards; the stock LuCI on 80 / 8080 and all firmware features are unaffected.

---
## 8. Adapting to another router or firmware

The port is designed as a pure overlay. Moving to another router of a similar class (OpenWrt + **Lua LuCI** + uhttpd) means re-syncing the stock assets, checking the prerequisites below and adjusting a few constants.

### 8.1 Checklist

| # | Check | Command on the router (SSH) | If it fails |
| --- | --- | --- | --- |
| 1 | Firmware uses **Lua LuCI** (not ucode-only) | `ls /usr/lib/lua/luci/sgi/cgi.lua /usr/lib/lua/luci/template.lua /usr/lib/lua/luci/cbi.lua` | OpenWrt 24.10+ ucode-only images lack the Lua runtime; this port **does not apply** — rewrite the wrapper for ucode or use upstream's ucode theme |
| 2 | `uhttpd` with `/etc/config/uhttpd` | `which uhttpd; ls /etc/config/uhttpd` | Other web servers require rewriting step 3 of 5.6 and the CGI environment assumptions (`SCRIPT_FILENAME`, `PATH_INFO`, `SERVER_PORT`) |
| 3 | Shared controllers / CBI models | `ls /usr/lib/lua/luci/controller /usr/lib/lua/luci/model/cbi` | Adjust `private_luadir` and the cache-invalidation directory list in the wrapper |
| 4 | Stock static assets exist | `ls -d /www/luci-static/{istore-ui,nradio,resources}` | Remove missing entries from `COLLECT` in `sync_shared.py` and `REQUIRED_SHARED` in `instance_tree.py` (plain OpenWrt can keep only `resources`) |
| 5 | Stock theme views exist | `ls /usr/lib/lua/luci/view/themes/nradio/{header,header_simple,footer,footer_simple}.htm /usr/lib/lua/luci/view/sysauth.htm` | On non-NRadio firmware drop the `themes/nradio` overlay: remove them from `sync_shared.py` and keep `carbon.theme.name=carbon` |
| 6 | Wireless takeover condition | `ls /usr/lib/lua/luci/model/cbi/nradio_wifi/devcfg.lua`; in Lua `require("luci.nradio").has_own_wlan()` true and `has_ptype("ac")` false | When unmet, the wrapper **skips** the takeover automatically and `/admin/network/wireless` stays the stock page; edit the condition at wrapper lines 233–270 to force it |
| 7 | Log sources | `ls /var/log/messages /var/log/secure /var/log/cron; which logread` | Without rsyslog files the log page falls back to `dmesg`; add a `logread` branch in `logs.lua` if needed |
| 8 | System tools | `which iw iwinfo ubus ip; ls /proc/net /sys/class` | Missing `iw`/`iwinfo` only empties wireless realtime data; other pages rely on `/proc`, `/sys`, `ubus` |
| 9 | Port 10086 free | `netstat -lntp \| grep 10086` (or `ss -lntp`) | Set both `CARBON_LISTEN_HTTP=0.0.0.0:<port>` and `CARBON_HTTP_PORT=<port>` |
| 10 | Overlay writable | `df -h /overlay; touch /overlay/.wtest && rm /overlay/.wtest` | Free ~12 MB, or point `CARBON_REMOTE_ROOT` to another persistent writable directory |
| 11 | LAN can reach the port | Default OpenWrt `lan` zone has `input=ACCEPT` | Add a firewall rule allowing 10086/tcp for special setups (never touch existing uhttpd sections) |
| 12 | Web login works | Log in to the stock LuCI in a browser | `verify_carbon10086.py` logs in with `CARBON_LUCI_USER` / `CARBON_LUCI_PASSWORD` |

### 8.2 Standard steps for a new device

```bash
# 1. clone and install dependency
git clone https://github.com/h910056902/luci-theme-carbon.git
cd luci-theme-carbon
python -m pip install paramiko

# 2. write connection settings
copy port\.env.example port\.env        # Linux/macOS: cp port/.env.example port/.env

# 3. pull stock firmware assets from the target device
python port/sync_shared.py

# 4. validate the merged tree
python port/instance_tree.py

# 5. /tmp-only preflight
python port/preflight.py

# 6. deploy the 10086 instance
python port/deploy_carbon10086.py

# 7. browse http://<device-ip>:10086/
# 8. adjust the reference-device assertions in verify first (see 8.3)
python port/audit_carbon10086.py
python port/verify_carbon10086.py
```

### 8.3 What to edit when changing devices

| Goal | Where | Notes |
| --- | --- | --- |
| Port / instance root | `port/.env`: `CARBON_LISTEN_HTTP`, `CARBON_REMOTE_ROOT`, `CARBON_HTTP_PORT` | No code change; `PROBE_PORT` is derived from `CARBON_LISTEN_HTTP` |
| Instance cookie name | wrapper lines 349, 368; `carbon10086/api.lua` line 46 | All three must match; clear old browser cookies and redeploy |
| Cache files / module list | wrapper line 48 (module list), line 55 (`/tmp/carbon10086-modcache.sig`), lines 76/153 (`/tmp/luci-indexcache-carbon10086`) | **New** `carbon10086/*.lua` modules must be added to line 48 or bytecode cache invalidation may miss them |
| Menu entries / titles | wrapper `dsp.createtree()` lines 157–175, 195–331 | e.g. the injected `admin_system/admin` entry, hidden pages, theme switch |
| Pinned theme snapshot | `port/instance/www/luci-static/carbon/` | To adopt newer upstream files, copy changed files from `htdocs/luci-static/carbon/` and update `root/usr/share/carbon/version` |
| Verification baseline | `port/verify_carbon10086.py` | Hostname `nradio.in`, model `HC-WT9500`, LAN subnet `192.168.66.x`, reference client MACs/hostnames, menu counts/labels, page text. Expect a batch of FAILs on other hardware until these are adjusted |
| Required file lists | `port/instance_tree.py`: `REQUIRED_OVERLAY`, `REQUIRED_SHARED` | Keep in sync when files are added/removed; packaging fails early instead of deploying a partial tree |
| Stock asset collection map | `port/sync_shared.py`: `COLLECT` | Adjust when firmware paths differ (e.g. login template location) |

### 8.4 Following upstream

```bash
git fetch upstream
git checkout main
git merge upstream/main          # resolve README conflicts if any; port/ is usually untouched
git push origin main
```

- Repository root (`htdocs/`, `root/`, `ucode/`, …) tracks upstream; upstream `Makefile` and `scripts/check-version.sh` keep working for theme development.
- The upstream runtime files inside `port/instance/` are a **pinned snapshot** and do not change on merge. When you decide to update the instance runtime, copy the changed files and run the full verification chain:

  ```bash
  python port/preflight.py
  python port/deploy_carbon10086.py
  python port/audit_carbon10086.py
  python port/verify_carbon10086.py
  ```

- At publication time the instance snapshot is `987f016` (`v1.2.6-1`) while the repository root is `a43fe4d` (`v1.2.6-2`, one extra route-filtering fix in `carbon.js` / `topology.js`). To adopt that fix in the instance, overwrite those two files in the instance snapshot and redeploy/verify.

### 8.5 Firmware upgrade / factory reset

- **Keep-settings upgrade**: the instance directory in `/overlay` and `/etc/config/{uhttpd,carbon}` usually survive, but firmware may refresh `/www/luci-static/*`, CBI models or views. Afterwards rerun `sync_shared.py` → `instance_tree.py` → `preflight.py` → `deploy_carbon10086.py` → audit/verify.
- **Factory reset**: `/overlay` and `/etc/config` are wiped and the 10086 instance disappears; stock 80/8080 LuCI is unaffected. Keep `port/instance/` (plus `custom/logo.*` if desired) and `port/.env` on your PC and redeploy from 5.2.
- The wrapper compares mtimes of `/usr/lib/lua/luci/controller`, `model/cbi`, `/usr/share/luci/menu.d` and clears the private index cache automatically.

---

## 9. Development guide

### 9.1 Code map

| Need | File(s) | Notes |
| --- | --- | --- |
| Request entry / routing / menu / theme mode / cookies / caches | `port/instance/www/cgi-bin/luci` (387 lines) | Re-run `preflight` (syntax) and `deploy` after edits |
| New API endpoint | `carbon10086/api.lua` + module | See 9.3 |
| Data collection (system / network / temps / conntrack / devices) | `carbon10086/data.lua` | Read-only `/proc`, `/sys`, `ubus`, `ip` |
| Topology (wired / routes) | `carbon10086/topology.lua` | Parses `ip neigh`, bridge info, routing table |
| Wireless state | `carbon10086/wireless.lua` | `iw dev`, `ubus` client lists, UCI wireless |
| Custom device names | `carbon10086/names.lua` | Per-MAC `device` sections in `/etc/config/carbon` |
| Carbon settings (dashboard / simple menu / language / layout / logo) | `carbon10086/settings.lua` | Writes `/etc/config/carbon`; language writes `luci.main.lang` |
| Logs | `carbon10086/logs.lua` | `/var/log/*` with rotation fallback and `dmesg` |
| OCSpeed status / media summary | `carbon10086/ocspeed.lua` | Read-only `/tmp/ocspeed` + `/etc/openclash-helper` files (status, progress, `sites.json`, `nodes.json`, group-delay cache) and fixed invocations of `speedswitch.sh run|enable|disable` (lock/rate-limited launch; scheduled auto-test toggle mirrors the ocspeed page header switch); never accepts user input in shell commands |
| OpenClash controller client | `carbon10086/openclash.lua` | Reads runtime YAML locally for secret/port, talks only to `127.0.0.1`; normalized summary, manual group selection (Selector/URLTest/Fallback, incl. fixed picks for auto groups) delay tests for every node, advanced settings summary and whitelisted writes (proxy mode live PATCH; TUN/China-IP-route/traffic flags + guarded init-script restart); ocspeed block marks are advisory; secret and config path never leave the router |
| JSON encode/decode | `carbon10086/json.lua` | Pure Lua (firmware may lack `cjson`) |
| Helpers / command exec / `instance_root` | `carbon10086/util.lua` | `M.exec` uses `io.popen`; always whitelist arguments |
| Shared JS / global CSS | `www/luci-static/carbon/carbon-luci.js`, `carbon-10086.css` | Loaded on all Carbon pages via header/footer |
| Page-specific enhancement | `wireless.{css,js}`, `hosts.{css,js}`, `logview.{css,js}`, `firewall.css`, `procmgr.css`, `realtime-embed.js`, `openclash-earth.{css,js}` + `openclash-earth/**`, `openclash-carbon.css`, `istore-carbon.css` | Loaded by the matching private view or route, scoped to the page/instance; Earth picker is injected by `footer.htm` only on `admin/services/openclash` (all subroutes except the `/ocspeed` speed-test app) and bundles its globe libs/world data offline; `openclash-carbon.css` skins OpenClash pages without touching vendor CSS/JS |
| Templates | `port/instance/usr/lib/lua/luci/view/**` | Overlay private views |
| Private CBI models | `port/instance/usr/lib/lua/luci/model/cbi/**` | Currently `admin_network/wifi.lua`, `admin_system/crontab.lua` |
| Extra Chinese strings | `www/luci-static/carbon/i18n/carbon10086-zh-cn.js` | ~100 key/value pairs used by `carbon.js` via `data-t` |
| Tooling | `port/*.py` | See 3.1 and appendix |

### 9.2 Lifecycle and cache rules

1. **Static assets** (`.css` / `.js` / `i18n/*.js`): besides redeploying, bump the `?v=` query in the template that references them, or browsers serve stale files. Current references:
   - `themes/carbon/header.htm`: `wireless.css?v=20261231d`, `hosts.css?v=20261231b` (plus Carbon's built-in assets);
   - `themes/carbon/footer.htm`: `carbon-luci.js?v=20261229e`, `realtime-embed.js?v=20261230c`, `wireless.js?v=20261231f`, `hosts.js?v=20261231b`, `openclash-carbon.css?v=20270101f`, `openclash-earth.js?v=20270101f` (the Earth loader appends its own `?v=` to CSS/globe/vendor assets); `admin/store` routes load `istore-carbon.css?v=20261231a`;
   - page-level assets are referenced in their private views or `carbon-10086.css`.
2. **Wrapper** (`www/cgi-bin/luci`) needs no module-cache invalidation, but it is a CGI script and must be mode `0755` (the packager enforces this).
3. **`carbon10086/*.lua`**: the wrapper clears `/tmp/luci-modulecache/636172626F6E31303038362E*` when the `mtime:size` signature changes. **New modules** must be added to the `names` list at wrapper line 48.
4. **Private views / CBI models**: the wrapper watches `private_viewdir`, `themes/carbon` and system directories and removes `/tmp/luci-indexcache-carbon10086`; the menu tree is rebuilt on the next request. If stale menus persist, delete the cache manually.
5. All private modules go through `luci.cacheloader`; preflight only validates syntax/loading with the system `luci.template.parser` and does not populate `/tmp/luci-modulecache`.

### 9.3 Adding an API endpoint

**GET example**:

```lua
-- port/instance/usr/lib/lua/carbon10086/data.lua
function M.hello()
	return { hello = "world", time = os.time() }
end
```

Add to the GET `handlers` table in `api.lua` (lines 157–179):

```lua
["hello"] = function() return D.hello() end,
```

**POST example** (JSON body already parsed to a Lua table):

```lua
-- POST handlers table in api.lua (lines 137–147)
["hello-set"] = function() return { ok = true, got = body.name } end,
```

Rules:

- Session validation (`carbon10086_sysauth` → `ubus session get`, `user == "root"`) and POST CSRF checks (`X-Requested-With: XMLHttpRequest` or same-origin `Origin` / `Referer`) are handled centrally in `api.lua`; never bypass them.
- Tables are encoded by `json.lua`; wrap arrays with `J.arr({...})` (an empty `{}` encodes as an object). Returning `nil` yields `null`.
- Unknown endpoints return 404 `{"error":"not_found"}`; wrong methods return 405.
- POST JSON limit is 1 MB; logo upload limit is 256 KB.
- Quick browser test after login:

  ```js
  fetch("/cgi-bin/luci/carbon-api/hello", { credentials: "same-origin" }).then(r => r.json()).then(console.log)
  ```

- Add an assertion in `port/verify_carbon10086.py` to prevent regressions.

### 9.4 Adding or overriding a page

**A. Override a shared view** (only inside the 10086 instance):

1. Create a file with the same template name under `port/instance/usr/lib/lua/luci/view/`.
2. Start the template with `<%+header%>` and end with `<%+footer%>` to get the active theme shell (Carbon or NRadio); put Lua in `<% ... %>` and localizable strings in `<%:English text%>`.
3. Overlay resolution only applies to paths under LuCI's `template.viewdir`, i.e. pages rendered through LuCI's template mechanism.
4. When `theme.name = nradio`, only `indexer.htm`, `carbon/theme.htm` and `themes/nradio/*` may be overridden (wrapper lines 105–108), keeping stock theme pages untouched.

**B. Add a menu page**:

- Use a template target (`dsp.template("carbon/settings")`), a CBI map (`dsp.cbi("some/model")`) or `dsp.alias(...)` and inject a node into the right parent in `dsp.createtree()` (see the `carbon-update` node at lines 315–326 for the seven fields: `nodes/target/title/order/leaf/module/full`).
- Fetch data via `carbon-api/*` and keep interaction in `www/luci-static/carbon/<page>.js`, included with a versioned `<script>` tag; same for CSS.

**C. Override a CBI model**:

- Drop the file at `port/instance/usr/lib/lua/luci/model/cbi/<relative>.lua`; `cbi.load()` prefers the private file for relative model names.
- Current examples:
  - `admin_network/wifi.lua`: small 4-line fix so the WEP key slot resolves to slot 1 when encryption is not WEP; everything else is upstream LuCI;
  - `admin_system/crontab.lua`: localized expanded copy with unchanged save logic.
- Keep the original `Map` definitions, `apply`/`save` behaviour and validation intact — only presentation should change.

### 9.5 Styling, theming and accessibility

- **Scope all enhancements**: anchor private CSS to a page root or dedicated class (`body.cb-hosts-page`, `.cb-wireless`, …). Never write global selectors such as `button {}` or `input {}` that could leak into vendor pages with their own design (OpenClash, ocspeed).
- **Light and dark**: verify contrast in both modes; prefer `--cb-*` / Carbon theme variables over hard-coded light-only colours.
- **Keep semantics**: form submission, CBI validation, `apply`/`save`, hidden fields and `cbi-*` names must stay as they are. Enhancement scripts only add "shell" pieces (hero, status, empty state, dirty hint, sticky footer bar) around the native form.
- **Mobile**: ≤ 768 px tables scroll horizontally, buttons never overflow, the sticky action bar leaves bottom safe spacing for the last row.
- **No external CDNs**: fonts, icons and scripts must be local.
- **Login page**: `view/sysauth.htm` is a standalone Carbon login card and must not depend on `carbon-luci.js` (verify asserts this); its responsive/dark/light styling is self-contained in inline CSS / `carbon-10086.css`.

### 9.6 Language and strings

- Use LuCI `<%:...%>` for stock strings; add port-specific translations to `i18n/carbon10086-zh-cn.js` as `"English": "中文"`. `carbon.js` replaces `data-t` texts according to `<html lang>`.
- For bilingual JS use `window.Carbon.t()` when available or branch on `document.documentElement.lang`.
- The language setting calls `POST carbon-api/language-set` (`settings.lua:set_language`), which writes the global `luci.main.lang`; pin Chinese after tests with `uci set luci.main.lang=zh_cn && uci commit luci`.
- Never put non-ASCII text into remote shell commands (`rsh.run` is ASCII-only); Chinese lives only in local files, which are uploaded as bytes.

### 9.7 Recommended edit-verify loop

```bash
python port/preflight.py           # Lua modules / templates / static syntax
python port/deploy_carbon10086.py  # deploy and see it live
python port/audit_carbon10086.py   # read-only route/asset crawl
python port/verify_carbon10086.py  # full regression (modifies and restores data; restore luci.main.lang if needed)
```

Always bring final changes back into `port/instance/` and redeploy the complete tree so the repository matches the router.

---

## 10. Verification, testing and troubleshooting

### 10.1 The four verification layers

| Layer | Tool | What it does | Router impact |
| --- | --- | --- | --- |
| 1. Local | `instance_tree.py`, `py_compile` | File completeness, overlay precedence, tarball build, script syntax | None |
| 2. Preflight | `preflight.py` | Uploads to `/tmp/c10086pf`: 14 Lua `loadfile` checks, 31 template `parse` checks, 11 `carbon10086.*` `require`s, JSON/device-name/language self-tests, then cleans up | `/tmp` only |
| 3. Deploy probe | `deploy_carbon10086.py` | Backup → extract → write `uhttpd.carbon10086` → reload/restart → local `wget` on `/cgi-bin/luci/carbon-api/board` expects `HTTP/` | Updates instance files and uhttpd section |
| 4. Audit + E2E | `audit_carbon10086.py`, `verify_carbon10086.py` | Crawl all 37 visible routes and referenced assets; 205 behavioural assertions | Audit read-only; verify writes and cleans test data (below) |

**What `verify_carbon10086.py` covers** (205/205 on the author's HC-WT9500):

- Anonymous access: `/` 302 to overview, anonymous 403 login card, sysauth-only legacy cookie rejected, cross-cookie isolation, wrong password stays on login;
- Login and shell: cookie renamed to `carbon10086_sysauth` with `Path=/cgi-bin/luci/`, admin-only menu tree, Argon config and duplicate entries hidden, language switch and restore;
- API: all 23 GET endpoints return 200 with expected structure (`logs` has dedicated source/filter/invalid-source tests; `openclash` summary checks groups/nodes, no secret/config path leak, login/CSRF enforcement, invalid group/node errors, auto group types manually selectable and blocked marks not refused, advanced settings shape + invalid-value rejection + no-op round-trip), POST CSRF rejection cases, device-name CRUD and validation, dashboard/simple-menu/settings save and reset, language switch, logo upload (unsafe SVG rejected, safe SVG accepted, old extensions removed, size limits) and reset;
- Page rendering: overview, realtime load/wireless/bandwidth, system/kernel logs, routes, firewall, process manager, wireless config (incl. aliases), hostnames, diagnostics, system settings, Carbon settings, theme switch, login page, OpenClash page with embedded Earth picker script, page-skin stylesheet and static assets;
- Theme and language: Carbon ↔ NRadio round-trip with correct shells/login and restore; zh/en text spot checks;
- Cleanup: all test device names, layout, simple menu, default home, content width, logo and theme are restored.

**Side effects of running verify**:

1. Temporarily creates/deletes a test device name and resets/restores dashboard, simple menu, logo and related settings.
2. The language test leaves `luci.main.lang` as `auto`; to pin Chinese again:

   ```bash
   ssh root@<router> "uci set luci.main.lang=zh_cn && uci commit luci"
   ```

3. The hostnames test briefly edits `/etc/config/dhcp`; run `uci revert dhcp` afterwards and confirm `md5sum /etc/config/dhcp` matches the pre-test value.
4. It contains reference-device assertions (see 8.3); adjust for other devices first.

### 10.2 Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Port 10086 refuses connections | uhttpd section not active or port conflict | `uci show uhttpd.carbon10086`; `ps \| grep uhttpd`; `/etc/init.d/uhttpd reload`; `netstat -lntp \| grep 10086` |
| 502 / 500 / blank page | Wrapper syntax error, mode not 0755, `SCRIPT_FILENAME` not ending in `/www/cgi-bin/luci`, missing `luci.sgi.cgi` | `python port/preflight.py` for `LUA_FAIL`; `ls -l <instance>/www/cgi-bin/luci`; `wget -S -O /dev/null http://127.0.0.1:10086/cgi-bin/luci/` |
| Lua changes not taking effect | Bytecode or index cache not invalidated (new module missing from wrapper list) | `rm -f /tmp/luci-indexcache-carbon10086 /tmp/carbon10086-modcache.sig; rm -f /tmp/luci-modulecache/636172626F6E31303038362E*` |
| CSS/JS changes not visible | Browser cache or `?v=` not bumped | Bump the version query, redeploy, hard-refresh |
| Login loops back to login page | Old `sysauth` cookie, cookie not rewritten, `PATH_INFO` not passed | Clear site cookies; use `http://<ip>:10086/cgi-bin/luci/...`; if you changed the cookie name make sure all three places match |
| API GET returns `403 {"error":"denied"}` | No valid `carbon10086_sysauth` session or `ubus session get` failed | Log in again; ensure root login; check `ubus call session get '{"ubus_rpc_session":"..."}'` |
| API POST returns 403 while GET works | Reverse proxy rewrote `Host`, or cross-origin request | Access `http://<ip>:10086` directly; keep `Host` identical to browser origin and forward `Origin`/`Referer`; or send `X-Requested-With: XMLHttpRequest` |
| 10086 shows stock NRadio theme | `carbon.theme.name` is `nradio` (e.g. interrupted theme test) | Use `/admin/system/carbon-theme`, or `uci set carbon.theme.name=carbon && uci commit carbon` |
| Wireless page not Carbon-styled | `nradio_wifi/devcfg` absent or `luci.nradio.has_own_wlan()` false | See 8.1 #6; legacy overview remains at hidden `/admin/network/wireless/luci_overview` |
| Log page empty | Firmware does not write `/var/log/{messages,secure,cron}` and `dmesg` restricted | Check `dmesg \| tail` and `ls -l /var/log`; extend `logs.lua` per 8.1 #7 |
| `sync_shared.py` prints MISSING / WARNING | Stock directory absent or SSH credentials missing | Check `port/.env`; trim `COLLECT`/`REQUIRED_SHARED` for non-NRadio firmware; offline use `--from-root` |
| Many FAILs from `verify_carbon10086.py` on another device | Device baseline differs (hostname/model/subnet/MAC/menu text) | Read the first failures; they are mostly baseline assertions — adjust per 8.3 |
| `rollback_carbon10086.py` says `MISSING_UHTTPD` | `/tmp/carbon10086-backup` lost after reboot | Manual rollback (7.2) or upload local `port/backup/<timestamp>/{uhttpd,carbon}` to `/tmp/carbon10086-backup/` and rerun |
| Garbled Chinese in a Windows console | cp936 console vs UTF-8 output | `python -X utf8 port/<script>.py` or `chcp 65001` |
| `ModuleNotFoundError: paramiko` | Dependency missing | `python -m pip install paramiko` |

### 10.3 Read-only diagnostic commands (SSH, ASCII)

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

### 10.4 Known limitations

- Lua LuCI firmware only; ucode-only images would require rewriting the wrapper.
- Assumes the instance shares `/usr/lib/lua/luci` controllers/models with the stock LuCI.
- Wireless takeover depends on NRadio's `nradio_wifi/devcfg` and `luci.nradio`; other firmware falls back to the stock page.
- No HTTPS (plain HTTP restricted to private networks by `rfc1918_filter=1`); do not expose to the internet.
- `verify_carbon10086.py` is a reference-device regression script, not a universal test suite.
- No links are added to stock 80/8080 pages; port 10086 is a separate entry point. If you front it with a reverse proxy, `Host` and `Origin` must match or POSTs will be rejected by CSRF validation.

---
## 11. Security notes

### 11.1 Authentication and sessions

- **Login**: uses LuCI's root account and password verification (`luci.sgi.cgi` / `luci.dispatcher`); the instance never stores or checks plaintext passwords itself.
- **Cookie isolation**: the browser only holds `carbon10086_sysauth` (`Path=/cgi-bin/luci/`). The wrapper maps it to the internal `sysauth` before LuCI runs, rewrites `Set-Cookie: sysauth=` back to `carbon10086_sysauth`, and **drops any client-supplied `sysauth`**. Logins on 80/8080 never bleed into 10086 and vice versa (verify has dedicated rejection tests).
- **Session validation**: the JSON API does not rely on the LuCI dispatcher. `api.lua` reads `carbon10086_sysauth`, requires at least 8 hex characters, and validates it through `ubus call session get` requiring `user == "root"`; anything else returns `403 {"error":"denied"}`.

### 11.2 CSRF and cross-origin

- Every POST API requires one of: `X-Requested-With: XMLHttpRequest`, same-origin `Origin` (exact match against `Host` with `http://` or `https://`), or a same-origin `Referer` prefix. Missing or cross-origin → `403 denied`.
- uhttpd does not forward `X-Requested-With` to CGI by default, so the backend relies on `Origin` (always sent by modern browsers on same-origin POST) with `Referer` as fallback.
- **Reverse proxy warning**: keep the `Host` header equal to the browser-facing origin and forward `Origin`/`Referer`, or all writes will be rejected.

### 11.3 Input validation and output escaping

- **Logo upload** (`POST carbon-api/logo-upload`): binary upload, max 256 KB; PNG / JPEG / GIF / WebP / SVG detected by magic bytes (`settings.lua:detect_type`); SVG passes an `svg_safe` check that rejects scripts, event attributes, `foreignObject`, external references and similar (`logo_unsafe`); before writing `<instance>/www/luci-static/carbon/custom/logo.<ext>` older files with other extensions are removed; `logo-reset` only touches the fixed extension list (`svg/png/webp/jpg/gif`) — no path concatenation with user input, no traversal. Deploy excludes `custom/logo.svg` from the tarball so uploaded logos survive.
- **Device names / types** (`names.lua`): MAC must match `XX:XX:XX:XX:XX:XX` and is lowercased; names are UTF-8 validated, trimmed, whitespace collapsed, limited to 48 code points (also 192 UTF-16 units / 384 bytes), control/invalid code points rejected; types accept empty / `auto` or the whitelist `phone`, `tablet`, `pc`, `tv`, `speaker`, `game`, `printer`, `camera`, `nas`, `iot` (otherwise `invalid_type`); writes re-read the file for concurrency safety (up to 3 attempts).
- **Settings** (`settings.lua`): `content_width` only `standard|full`; dashboard/simple-menu fields are whitelisted tokens and validated menu paths (`dash_chars_ok`, `menu_chars_ok`, `menu_path_ok`); every write goes through `commit_with_revert` to roll back failures.
- **Logs** (`logs.lua`): `src` is limited to `messages` / `secure` / `cron` / `kernel` (others fall back to `messages`); `lines` clamped to 100–2000; `src` is never interpolated into shell, files are read via `nixio.fs`, `dmesg` runs a fixed command.
- **Realtime data**: `dev-stats` validates `dev` against an interface charset/whitelist before reading `/sys/class/net/<dev>/statistics/*` or `ubus network.device status`; wireless interface names come from UCI/`iw` parsing.
- **Templates**: dynamic text uses LuCI `<%=...%>` (auto HTML escape) or page-local `esc()`; JSON goes through `json.lua` with `Content-Length` and `Cache-Control: no-store`.
- **Lua shim**: if `luci.util.shellquote` is missing, the wrapper provides a POSIX single-quote escaper.

### 11.4 Network exposure

- `uhttpd.carbon10086` sets `rfc1918_filter '1'`, so only RFC1918 private sources are accepted; there is **no TLS**. Do not port-forward it to the internet or use it on untrusted networks.
- Port 10086 shares the same root credentials and ubus/rpcd session backend as 80/8080, so it does not weaken the existing trust boundary: anyone on the LAN who can reach 10086 could already reach the stock LuCI. For remote access use a VPN or an HTTPS reverse proxy.
- `script_timeout '3600'` leaves headroom for large pages (firewall rules, logs); lower it if you prefer.

### 11.5 Secret hygiene in the repository and scripts

- The repository contains **no** real router addresses, passwords, tokens, config backups or probe scripts; scripts read connection settings from environment variables or `port/.env`:
  - `port/.env` is ignored by `port/.gitignore`;
  - `port/.env.example` uses placeholders only (`192.168.1.1`, `your-router-root-password`, …);
  - all remote interactions use SSH/HTTP credentials from those variables.
- `openclash.lua` reads the mihomo controller secret/port from the router's runtime YAML (or UCI fallback) **locally** and connects only to `127.0.0.1`; the secret and config path are never included in API responses, logs, docs or the repository. Browser code only calls `carbon-api/openclash*`.
- `rsh.py` uses paramiko's `AutoAddPolicy` (trust-on-first-use on every connection). Convenient on a LAN, but for stronger protection switch to loading `known_hosts` and verifying host keys.
- Deploy stores `uhttpd` and `carbon` snapshots in local `port/backup/<timestamp>/` and router `/tmp/carbon10086-backup/`. These configs contain **no password hashes** (LuCI credentials live in `/etc/shadow`, which the scripts never touch). Local `backup/` is git-ignored anyway.
- Logs, ARP tables and hostnames shown on pages are LAN runtime data and never enter the repository.

### 11.6 Known boundaries

- The `carbon10086.api` has no rate limiting; an authenticated root session on the LAN can call it freely (same trust model as LuCI itself).
- System `dropbear` and firewall rules are not altered; `/admin/system/admin` is the stock CBI administration page implementing password changes.
- `verify_carbon10086.py` logs in with the credentials from `port/.env` and never writes them to logs or the repository.

---

## 12. License and third-party notices

### 12.1 License of this repository

- Root [`LICENSE`](LICENSE) is the **Apache License, Version 2.0**, identical to upstream [mrjoechen/luci-theme-carbon](https://github.com/mrjoechen/luci-theme-carbon), unmodified.
- Upstream theme code and derivatives remain under upstream's Apache-2.0.
- Code and documentation authored by this project under `port/` (wrapper, `carbon10086.*` modules, private views/styles/scripts, deployment and verification tooling, `PORTING*.md`, `port/README.md`) are released under the **Apache License 2.0**, Copyright 2026 h910056902 and contributors.
- Root [`NOTICE`](NOTICE) provides the attribution and modification statement required by Apache-2.0 section 4(d), lists third-party / firmware-derived files and the firmware assets that are **not redistributed**.

### 12.2 File provenance and ownership

| Category | Examples | Rights / license |
| --- | --- | --- |
| Upstream theme (repo root `htdocs/`, `root/`, `ucode/`, …) | `carbon.css`, `carbon.js`, `topology.js`, `brands.js`, `i18n/*`, `root/usr/share/carbon/*`, `ucode/*` | mrjoechen/luci-theme-carbon and contributors, Apache-2.0; brand glyphs in `brands.js` come from Simple Icons (CC0 1.0) |
| Pinned upstream snapshot inside the instance (18 files) | `port/instance/www/luci-static/carbon/{brands.js,carbon.css,carbon.js,logo.svg,topology.js,i18n/*}`, `usr/share/carbon/version` | Same as above, copied verbatim to pin the verified runtime version; `carbon.js` carries one local patch (iStore simple-menu entry) and `version` is bumped to `1.2.6-r2` |
| Original project work (most of the 67 overlay files) | `usr/lib/lua/carbon10086/{api,data,json,logs,ocspeed,openclash,topology,util,wireless}.lua`, `www/index.html`, `www/cgi-bin/luci`, `view/carbon/*`, `view/themes/carbon/*`, `view/sysauth.htm`, `view/admin_status/{load,bandwidth,wireless,syslog,dmesg,routes,index}.htm`, `view/admin_network/{wifi_overview,wifi_status}.htm`, `view/indexer.htm`, `view/nradio_plugin/confirm_submit.htm`, all `carbon/*.css|js` (`firewall.css`, `hosts.*`, `logview.*`, `procmgr.css`, `wireless.*`, `realtime-embed.js`, `carbon-luci.js`, `carbon-10086.css`, `openclash-earth.*`, `openclash-carbon.css`, `istore-carbon.css`, `openclash-earth/{regions.js,openclash-earth-globe.js}`, `i18n/carbon10086-zh-cn.js`) | This project, Apache-2.0; some views (`load`, `bandwidth`, `wireless`, `iptables`, …) are adapted from OpenWrt LuCI views and retain the original copyright and Apache-2.0 headers |
| Bundled third-party libraries/data (Earth picker) | `carbon/openclash-earth/vendor/{d3-array.min.js,d3-geo.min.js,topojson-client.min.js}` + license files, `carbon/openclash-earth/world-110m.json` + `vendor/world-atlas.LICENSE.txt` | Unmodified third-party files, not Apache-2.0: d3-array/d3-geo/topojson-client under ISC (d3-geo bundle also carries the MIT GeographicLib notice), world-atlas TopoJSON built from public-domain Natural Earth data; details and license copies in `NOTICE` and next to the files |
| Ported from upstream | `usr/lib/lua/carbon10086/names.lua`, `settings.lua` | Ported from upstream `luci.carbon_names` / `luci.carbon_update` (rpcd ucode), Apache-2.0, attribution in file headers |
| OpenWrt LuCI derivatives | `view/admin_status/{load,bandwidth,wireless,iptables,index}.htm`, `view/cbi/wireless_modefreq.htm`, `view/admin_network/*`, `view/nradio_plugin/confirm_submit.htm`, … | Original copyright OpenWrt / LuCI authors (`Copyright 2008 Steven Barth`, `Copyright 2008-2015/2010 Jo-Philipp Wich` et al., Apache-2.0) |
| Modified vendor firmware pages (**not** Apache-2.0-only) | `view/admin_status/kp_procmgr.htm` (istore-ui process page), `view/admin_status/iptables.htm` (one-line stylesheet change), `view/nradio_wifi/{template,wifi_advance,wifi_underline}.htm`, `model/cbi/admin_network/wifi.lua` (stock Wi-Fi model, 4-line WEP slot fix) | Original rights remain with NRadio / iStoreOS firmware and authors; the port's modifications are contributed under Apache-2.0, but these files are not useful without that firmware. See `NOTICE` sections "Firmware-derived files" and "Firmware assets NOT redistributed" |
| **Not redistributed** stock assets (fetched by `sync_shared.py` from the user's device) | `/www/luci-static/{istore-ui,nradio,resources}/**` (incl. OpenClash and LuCI resources), `themes/nradio/{header,header_simple,footer,footer_simple}.htm`, stock `/usr/lib/lua/luci/view/sysauth.htm` (stored as `themes/nradio/sysauth.htm`), iStore assets installed on the device (`/www/luci-static/istore/**`, `/usr/lib/lua/luci/{controller/store.lua,view/store/main.htm}`; only symlinked into the instance, never copied) | Not part of this repository and not covered by this project's Apache-2.0 grant; rights remain with their respective projects/vendors (e.g. LuCI resources Apache-2.0, OpenClash resources with its authors, iStore/NRadio assets with the vendor) |

### 12.3 Redistribution checklist

1. Keep root `LICENSE` and `NOTICE` and state prominently in the README that this is a modified fork of upstream `mrjoechen/luci-theme-carbon`;
2. Do not remove existing copyright/license headers from source files;
3. Do not publish `port/shared/`, vendor-only pages or closed-source components synced from your own device;
4. Do not use the names or trademarks of upstream authors, NRadio, iStoreOS, OpenWrt or OpenClash to imply endorsement;
5. Mark modified files per Apache-2.0 section 4(b) (this project centralizes them in `NOTICE`).

> This document is not legal advice; evaluate firmware-derived files under your local law and vendor terms before redistributing. If you are a rights holder and believe a file's attribution needs adjustment, please open an issue.

---

## 13. Appendix: API and tools reference

### 13.1 JSON API (prefix `/cgi-bin/luci/carbon-api/`)

Every endpoint requires a valid `carbon10086_sysauth` session (else 403). GET is side-effect free; POST requires same-origin `Origin` / `Referer` or `X-Requested-With: XMLHttpRequest`, and the body is JSON (except `logo-upload`).

**GET (23)**

| Endpoint | Parameters | Description |
| --- | --- | --- |
| `board` | — | Basic device info: hostname, model, firmware/kernel version, uptime (also used by the deploy probe) |
| `info` | — | Memory, load, uptime and similar system info |
| `cpu-stat` | — | Raw `/proc/stat` text for per-core usage on the realtime load page |
| `interfaces` | — | Network interface overview |
| `all-devices` | — | Summary of all network devices (dashboard / realtime pages) |
| `dev-stats` | `dev=<iface>`, optional `alt=<iface>` | Live RX/TX bytes/packets/rates for one interface |
| `net-devices` | — | Network device list (name, type, state) |
| `topology-wired` | — | Wired topology (bridges, neighbours, interfaces) |
| `topology-routes` | — | Routing table structure for the topology page |
| `leases` | — | DHCP leases |
| `wireless` | — | Wireless radios / SSIDs / channels / state |
| `host-hints` | — | Hostname hints aggregated from leases, neighbours and ARP |
| `device-names` | — | Custom device names and types |
| `stations` | `devs=<iface1,iface2>` | Associated wireless clients of the given interfaces |
| `neighbors` | — | ARP / neighbour table |
| `conntrack` | — | Connection tracking statistics and entries |
| `temperatures` | — | Temperature sensor readings |
| `languages` | — | Available languages and current language |
| `settings` | — | Carbon settings state (default home, width, dashboard, simple menu, theme, logo) |
| `logs` | `src=messages\|secure\|cron\|kernel`, `lines=100..2000` | Log lines and metadata; invalid `src` falls back to `messages` |
| `openclash` | optional `fresh=1` | Normalized OpenClash/mihomo summary: `{ok, ts, running, mode, groups:[{name,type,now,selectable,all}], nodes:{name:{type,alive,delay,history}}, marks, ods}`; cached briefly (`fresh=1` skips the cache); adds read-only favourite/block marks and `ocspeed` delay fallback (API delay wins); `selectable` is true for manually selectable group types (Selector/URLTest/Fallback); `adv` carries `{proxy_mode, en_mode, base_mode, tun, tun_mix, stack_type, china_ip_route, router_self_proxy, enable_udp_proxy, disable_udp_quic, ipv6_enable}`; never includes secret/config path |
| `ocspeed` | — | Lightweight status for the auto-test button: `{ok, busy, phase, msg, pct, enabled, interval, group, last_run, status_ts, duration, switched, status_now}`; `enabled/interval/group` mirror the ocspeed page auto-test settings; reads local files only, no logs/config |
| `ocspeed-media` | — | Streaming/AI reachability summary built from local `sites.json`/`nodes.json` and `/tmp/ocspeed/gdelay_*.json` (`≥4900 ms` treated as timeout): `{ok, ready, ts, group, nodes, sites:[{name,cat,host,full,pool,avail,timeout,best,top,ts}], rows:[{n,t,d,fav,block,cur,v,ai,med}], gemini}`; group `host` only, `gemini` exposes only `{ok,delay,ts}` |

**POST (16)**

| Endpoint | Body | Description |
| --- | --- | --- |
| `logo-upload` | binary image (≤ 256 KB) | Upload logo; PNG / JPEG / GIF / WebP / SVG (SVG validated); returns `{ok, logo}` or `{ok:false, error}` |
| `logo-reset` | `{}` | Remove custom logo and restore default |
| `language-set` | `{"lang":"zh_cn"}` | Set UI language (writes `luci.main.lang`, a global setting) |
| `dashboard-set` | `{action:"set", hero, sections, monitor, tiles, details, topology}` | Save dashboard layout; fields use whitelisted tokens |
| `dashboard-reset` | `{}` (or `{action:"reset"}`) | Restore default dashboard layout |
| `simple-menu-set` | `{action:"set", common:"...", system:"..."}` | Save simple menu |
| `simple-menu-reset` | `{}` (or `{action:"reset"}`) | Restore default simple menu |
| `device-name-set` | `{mac, name, type}` | Create/update a custom device name; empty `name` restores automatic naming |
| `device-names-reset` | `{}` | Clear all custom device names |
| `settings-set` | `{default_home?: bool, content_width?: "standard"\|"full"}` | Save general settings |
| `openclash-select` | `{group, name}` | Manually switch `group` to `name`: Selector, URLTest and Fallback accept it (URLTest/Fallback get a fixed pick via mihomo `PUT /proxies/<group>`), other group types return `readonly_group`; blocked nodes are not refused; validates `bad_group`/`bad_node`; invalidates summary cache |
| `openclash-delay` | `{group}` or `{group, name}` | Run a single manual latency test (URL `http://www.gstatic.com/generate_204`, 5000 ms timeout) for a group or node; 3 s group / 1 s node rate limit; dead-node 503/408/504 responses return `{ok:true, delays:{}}`; every node can be tested, including blocked ones |
| `openclash-service` | `{op}` or `{action}` (`start`/`stop`) | Start or stop the OpenClash service in the background; polls state via the summary |
| `openclash-advanced` | any of `{proxy_mode, tun, china_ip_route, router_self_proxy, enable_udp_proxy, disable_udp_quic, ipv6_enable}` (all optional) | Whitelisted OpenClash settings write. `proxy_mode` (`rule`/`global`/`direct`) is persisted in UCI and applied live via mihomo `PATCH /configs`; other fields (`tun` bool → `en_mode` `-tun`, sets `stack_type=mixed` if unset; `china_ip_route` `0`/`1`/`2`; bool flags → `1`/`0`) are committed together and OpenClash is restarted in the background (fixed init-script command) when enabled; returns `{ok, changed, restarting, live, proxy_mode, adv}`; rejects invalid values (`bad_request`), while an auto test runs (`busy`) and rapid repeated restarts (`rate_limited`) |
| `ocspeed-run` | `{}` | Start one full `speedswitch.sh run` in the background (fixed script path, no user input; same entry point as the ocspeed page “测速并切换” button); refuses while busy (`{ok:false, busy:true, error:"busy"}`), rate-limits repeated starts, returns `{ok:false, error:"unavailable"}` when the script is missing |
| `ocspeed-auto` | `{"enabled":bool}` | Enable/disable the scheduled auto test by calling `speedswitch.sh enable` / `disable` (same UCI `ocspeed.main.enabled` and cron line the ocspeed page “自动测速” switch controls); returns the fresh `ocspeed` status (`ok:true`, `enabled`, `interval`, `group`, …) or `{ok:false, error:"unavailable"}` |

**Errors**: `{"error":"denied"}` (403), `{"error":"not_found"}` (404), `{"error":"method_not_allowed"}` (405), `{"error":"invalid_json"}` / `{"error":"too_large"}` (400/413), `{"error":"internal"}` (500). Validation failures are HTTP 200 with `{"ok":false,"error":"..."}` (e.g. `logo_unsafe`, `invalid_type`).

### 13.2 Tool scripts

| Script | Purpose | Arguments / environment |
| --- | --- | --- |
| `port/portcfg.py` | Config loader (env > `port/.env` > defaults) | — |
| `port/rsh.py` | paramiko wrapper: `connect` / `run` / `run_bytes` / `upload` | Reads `CARBON_*` via `portcfg` |
| `port/sync_shared.py` | Pull stock assets from router (or local rootfs) into `port/shared/` | `--from-root DIR`, `--print` |
| `port/instance_tree.py` | Merge `instance/` + `shared/`, validate, build tarball | `--list`, `--extract DIR [--force]` |
| `port/preflight.py` | Upload merged tree to `/tmp/c10086pf`, run Lua/template/module checks, clean up | — |
| `port/deploy_carbon10086.py` | Backup, upload/extract, write `uhttpd.carbon10086`, reload, probe | `CARBON_REMOTE_ROOT`, `CARBON_LISTEN_HTTP` |
| `port/rollback_carbon10086.py` | Restore `uhttpd` / `carbon` from `/tmp/carbon10086-backup` and reload | — |
| `port/verify_carbon10086.py` | End-to-end regression (205 checks on reference device) | `CARBON_HTTP_HOST`, `CARBON_HTTP_PORT`, `CARBON_LUCI_USER/PASSWORD` |
| `port/audit_carbon10086.py` | Crawl visible menu pages and referenced assets, report failures/broken links | same as verify |

### 13.3 One-liner sequence (repo root)

```bash
python port/sync_shared.py          # once: sync stock assets (read-only)
python port/instance_tree.py        # validate 306 files
python port/preflight.py            # /tmp preflight
python port/deploy_carbon10086.py   # deploy to 10086
python port/audit_carbon10086.py    # page/asset audit
python port/verify_carbon10086.py   # end-to-end regression
python port/rollback_carbon10086.py # roll back when needed
```

---

*Document version: 2027-01-01 · Repository: `h910056902/luci-theme-carbon` `main` (based on upstream `a43fe4d`, instance snapshot `987f016`).*
