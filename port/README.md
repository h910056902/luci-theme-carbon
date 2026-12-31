# port/ — Carbon 10086 isolated LuCI instance

This directory is an addition to the upstream Carbon theme ([mrjoechen/luci-theme-carbon](https://github.com/mrjoechen/luci-theme-carbon), Apache-2.0), not part of upstream. The repository root tracks upstream `main` (`a43fe4d`, `v1.2.6-2`); the Carbon runtime files in `instance/www/luci-static/carbon/` and `instance/usr/share/carbon/version` are pinned to upstream `987f016` (`v1.2.6-1`) used by the isolated instance, with one local patch: `carbon.js` adds the iStore entry to the simple menu and `version` is bumped to `1.2.6-r2`.

This directory contains the tooling and the tracked overlay for running Carbon as a **separate LuCI instance** (default port 10086) on NRadio HC-WT9500 firmware, without touching the stock LuCI instances on ports 80/8080.

Full adaptation guide: [`../PORTING.zh-CN.md`](../PORTING.zh-CN.md) (Chinese) · [`../PORTING.md`](../PORTING.md) (English). License: Apache-2.0, see [`../LICENSE`](../LICENSE) and [`../NOTICE`](../NOTICE).

## Layout

| Path | Tracked | Purpose |
| --- | --- | --- |
| `instance/` | yes | Overlay (85 files): docroot `index.html` redirect, private CGI wrapper, `carbon10086.*` Lua modules (incl. the local mihomo client and the read-only `ocspeed` media/status bridge with guarded `speedswitch.sh run|enable|disable` launchers for the OpenClash Earth workbench, synced with the ocspeed page), private views/CBI models, private CSS/JS (incl. the offline Earth workbench with bundled d3/topojson/Natural Earth assets, soft scan/arrival globe motion, real brand icons, an OpenClash advanced-settings tab, the OpenClash page skin `openclash-carbon.css` and the iStore layer `istore-carbon.css`), plus a pinned snapshot of the upstream Carbon runtime files the port was verified with |
| `shared/` | no | Unmodified stock firmware assets copied from your own router by `sync_shared.py` (221 files) |
| `backup/` | no | Local `uhttpd` / `carbon` snapshots taken before every deployment |
| `.env` | no | Your real connection settings (copy from `.env.example`) |
| `.env.example` | yes | Template with placeholders only |
| `portcfg.py` | yes | Reads environment variables, then `port/.env`, then defaults |
| `rsh.py` | yes | paramiko helper; remote commands are ASCII-only |
| `sync_shared.py` | yes | Pull stock firmware assets into `shared/` (`--from-root DIR` for offline rootfs) |
| `instance_tree.py` | yes | Merge `instance/` + `shared/`, validate required files, build the deployment tarball |
| `preflight.py` | yes | Upload the merged tree to `/tmp` only: Lua `loadfile`, template parser, module load and self-tests |
| `deploy_carbon10086.py` | yes | Backup, upload/extract, write `uhttpd.carbon10086`, reload and probe |
| `rollback_carbon10086.py` | yes | Restore `uhttpd` / `carbon` from `/tmp/carbon10086-backup` and reload |
| `verify_carbon10086.py` | yes | End-to-end regression (205 checks against the author's HC-WT9500 baseline) |
| `audit_carbon10086.py` | yes | Crawl all visible menu pages and referenced static assets |

## Quick start

```bash
python -m pip install paramiko
cp port/.env.example port/.env        # Windows: copy port\.env.example port\.env
# edit port/.env -> CARBON_HOST, CARBON_SSH_PASSWORD, ...

python port/sync_shared.py            # once: pull stock assets from the device
python port/instance_tree.py          # expect 85 overlay + 221 shared = 306 files
python port/preflight.py              # /tmp-only syntax/template/module checks
python port/deploy_carbon10086.py     # deploy to port 10086
python port/audit_carbon10086.py      # read-only page/asset crawl
python port/verify_carbon10086.py     # full regression (see notes below)
```

Then open `http://<router>:10086/`.

## Environment variables

Set in the process environment or in `port/.env` (environment wins):

| Variable | Default | Used by |
| --- | --- | --- |
| `CARBON_HOST` | — (required) | SSH and HTTP tools |
| `CARBON_SSH_PORT` | `22` | SSH |
| `CARBON_SSH_USER` | `root` | SSH |
| `CARBON_SSH_PASSWORD` | — (required) | SSH |
| `CARBON_HTTP_HOST` | `CARBON_HOST` | verify / audit |
| `CARBON_HTTP_PORT` | `10086` | verify / audit |
| `CARBON_LUCI_USER` | `CARBON_SSH_USER` | verify / audit |
| `CARBON_LUCI_PASSWORD` | `CARBON_SSH_PASSWORD` | verify / audit |
| `CARBON_REMOTE_ROOT` | `/overlay/nradio-apps/openwrt-luci-carbon` | deploy / rollback |
| `CARBON_LISTEN_HTTP` | `0.0.0.0:10086` | deploy / probe / rollback |

## Notes

- **Nothing from `shared/` or `backup/` is committed**, and `.env` is git-ignored.
- `verify_carbon10086.py` logs in, modifies and restores device names, dashboard/simple-menu layout, default home, content width, logo, language and theme. It contains assertions specific to the author's HC-WT9500 (hostname `nradio.in`, model `HC-WT9500`, LAN `192.168.66.x`, reference MACs). Adjust those constants before running it on another device.
- After `verify`, `luci.main.lang` is left as `auto`. To pin Chinese: `uci set luci.main.lang=zh_cn && uci commit luci`. Run `uci revert dhcp` if the hostnames test left a pending change.
- `/tmp/carbon10086-backup` is on tmpfs and is lost after a reboot; local `backup/<stamp>/` keeps the snapshots.
- Deploy never overwrites `www/luci-static/carbon/custom/logo.*` on the router.
- If the firmware is not NRadio/iStoreOS-style, trim `COLLECT` in `sync_shared.py` and `REQUIRED_SHARED` in `instance_tree.py` accordingly (see section 8 of `PORTING.md`).
