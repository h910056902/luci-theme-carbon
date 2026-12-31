# -*- coding: utf-8 -*-
"""Deploy the private Carbon LuCI instance on port 10086.

Safety: backs up /etc/config/uhttpd and /etc/config/carbon (local + remote)
before touching anything. Existing uhttpd sections are never modified.
"""
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import instance_tree
import portcfg
import rsh

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
REMOTE_ROOT = portcfg.REMOTE_ROOT
LISTEN_HTTP = portcfg.LISTEN_HTTP
PROBE_PORT = portcfg.PROBE_PORT
REMOTE_BACKUP = "/tmp/carbon10086-backup"


def build_tar():
    return instance_tree.build_tar(skip_custom_logo=True)


def backup(c):
    stamp = time.strftime("%Y%m%d-%H%M%S")
    local_dir = os.path.join(HERE, "backup", stamp)
    os.makedirs(local_dir, exist_ok=True)

    # The remote backup keeps the pre-install state of the router (first deploy);
    # later deploys never overwrite it, so rollback always removes the instance.
    rsh.run(
        c,
        "mkdir -p " + REMOTE_BACKUP + " && "
        "if [ ! -f " + REMOTE_BACKUP + "/uhttpd ]; then cp -a /etc/config/uhttpd " + REMOTE_BACKUP + "/uhttpd; fi && "
        "if [ ! -f " + REMOTE_BACKUP + "/ORIGIN ]; then "
        "if [ -f /etc/config/carbon ]; then cp -a /etc/config/carbon " + REMOTE_BACKUP + "/carbon; echo PRESENT > " + REMOTE_BACKUP + "/ORIGIN; "
        "else echo ABSENT > " + REMOTE_BACKUP + "/ORIGIN; fi; fi",
    )
    rc, out, err = rsh.run(c, "cat /etc/config/uhttpd")
    with open(os.path.join(local_dir, "uhttpd"), "w", encoding="utf-8", newline="\n") as f:
        f.write(out)
    rc, out, err = rsh.run(c, "if [ -f /etc/config/carbon ]; then echo PRESENT; else echo ABSENT; fi")
    state = out.strip().splitlines()[-1] if out.strip() else "UNKNOWN"
    with open(os.path.join(local_dir, "STATE"), "w", encoding="utf-8", newline="\n") as f:
        f.write(state + "\n")
    if state == "PRESENT":
        rc, out, err = rsh.run(c, "cat /etc/config/carbon")
        with open(os.path.join(local_dir, "carbon"), "w", encoding="utf-8", newline="\n") as f:
            f.write(out)
    rc, org, err = rsh.run(c, "cat " + REMOTE_BACKUP + "/ORIGIN 2>/dev/null")
    print("backup snapshot:", state, "->", local_dir, "| remote original:", org.strip() or "UNKNOWN", REMOTE_BACKUP)


def main():
    try:
        data = build_tar()
    except RuntimeError as e:
        print("FAIL", e)
        return 1
    print("deploy target: %s  listen: %s" % (REMOTE_ROOT, LISTEN_HTTP))
    c = rsh.connect()
    try:
        backup(c)

        print("uploading instance tar (%d bytes)..." % len(data))
        rc = rsh.upload(c, data, "/tmp/carbon10086.tar")
        if rc != 0:
            print("FAIL upload rc", rc)
            return 1

        cmd = (
            "mkdir -p " + REMOTE_ROOT + "/www/luci-static && "
            "rm -rf " + REMOTE_ROOT + "/usr/lib/lua/carbon10086 "
            + REMOTE_ROOT + "/usr/lib/lua/luci/view/themes/carbon "
            + REMOTE_ROOT + "/usr/lib/lua/luci/view/carbon "
            + REMOTE_ROOT + "/usr/lib/lua/luci/view/indexer.htm "
            + REMOTE_ROOT + "/usr/lib/lua/luci/view/sysauth.htm "
            + REMOTE_ROOT + "/usr/share/carbon "
            + REMOTE_ROOT + "/www/luci-static/resources " + REMOTE_ROOT + "/www/luci-static/nradio "
            + REMOTE_ROOT + "/www/luci-static/istore-ui " + REMOTE_ROOT + "/www/luci-static/nradio-nui "
            + REMOTE_ROOT + "/www/luci-static/nradio-skin && "
            "tar -xf /tmp/carbon10086.tar -C " + REMOTE_ROOT + " && "
            # iStore (installed on the router at /www/luci-static/istore) is shared
            # into the private docroot by symlink so its SPA assets and the task/xterm
            # libraries it loads resolve under the 10086 instance too.
            "if [ -d /www/luci-static/istore ]; then ln -sfn /www/luci-static/istore " + REMOTE_ROOT + "/www/luci-static/istore; fi && "
            "if [ -d /www/luci-static/resources/tasks ]; then ln -sfn /www/luci-static/resources/tasks " + REMOTE_ROOT + "/www/luci-static/resources/tasks; fi && "
            "if [ -d /www/luci-static/resources/xterm ]; then ln -sfn /www/luci-static/resources/xterm " + REMOTE_ROOT + "/www/luci-static/resources/xterm; fi && "
            "chmod 755 " + REMOTE_ROOT + "/www/cgi-bin/luci && "
            "rm -f /tmp/carbon10086.tar /tmp/luci-indexcache-carbon10086 /tmp/carbon10086-modcache.sig "
            "/tmp/luci-modulecache/636172626F6E31303038362E* && echo DEPLOY_FILES_OK"
        )
        rc, out, err = rsh.run(c, cmd, 90)
        print("files:", out.strip(), err.strip())
        if "DEPLOY_FILES_OK" not in out:
            print("FAIL file deployment")
            return 1

        config_cmds = [
            "uci -q delete uhttpd.carbon10086 || true",
            "uci set uhttpd.carbon10086=uhttpd",
            "uci set uhttpd.carbon10086.enabled=1",
            "uci set uhttpd.carbon10086.listen_http=" + LISTEN_HTTP,
            "uci set uhttpd.carbon10086.rfc1918_filter=1",
            "uci set uhttpd.carbon10086.max_connections=100",
            "uci set uhttpd.carbon10086.max_requests=50",
            "uci set uhttpd.carbon10086.network_timeout=30",
            "uci set uhttpd.carbon10086.http_keepalive=20",
            "uci set uhttpd.carbon10086.tcp_keepalive=1",
            "uci set uhttpd.carbon10086.script_timeout=3600",
            "uci set uhttpd.carbon10086.home=" + REMOTE_ROOT + "/www",
            "uci set uhttpd.carbon10086.cgi_prefix=/cgi-bin",
            "uci commit uhttpd",
        ]
        rc, out, err = rsh.run(c, " && ".join(config_cmds), 60)
        print("uci uhttpd rc", rc, out.strip(), err.strip())

        probe = "wget -S -O /dev/null http://127.0.0.1:" + PROBE_PORT + "/cgi-bin/luci/carbon-api/board 2>&1 | grep -m1 'HTTP/'"
        rc, out, err = rsh.run(c, "/etc/init.d/uhttpd reload >/dev/null 2>&1; sleep 1; " + probe, 30)
        print("probe after reload:", repr(out.strip()))
        if "HTTP/" not in out:
            print("reload did not bind " + PROBE_PORT + ", restarting uhttpd...")
            rc, out, err = rsh.run(c, "/etc/init.d/uhttpd restart >/dev/null 2>&1; sleep 1; " + probe, 30)
            print("probe after restart:", repr(out.strip()))
        if "HTTP/" not in out:
            print("FAIL port " + PROBE_PORT + " not listening")
            return 1
        rc, out, err = rsh.run(c, "uci show uhttpd.carbon10086", 20)
        print(out.strip())
        print("PASS deploy complete")
        return 0
    finally:
        c.close()


if __name__ == "__main__":
    sys.exit(main())
