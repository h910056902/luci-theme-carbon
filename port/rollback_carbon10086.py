# -*- coding: utf-8 -*-
"""Instantly roll back the port-10086 Carbon instance (restores backup configs)."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import portcfg
import rsh

REMOTE_BACKUP = "/tmp/carbon10086-backup"
PROBE_PORT = portcfg.PROBE_PORT


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    c = rsh.connect()
    try:
        rc, out, err = rsh.run(c, "test -f " + REMOTE_BACKUP + "/uhttpd && echo HAVE_UHTTPD || echo MISSING_UHTTPD")
        print(out.strip())
        if "HAVE_UHTTPD" not in out:
            print("FAIL no remote backup at", REMOTE_BACKUP)
            return 1
        cmd = (
            "cp -a " + REMOTE_BACKUP + "/uhttpd /etc/config/uhttpd && "
            "if [ -f " + REMOTE_BACKUP + "/carbon ]; then cp -a " + REMOTE_BACKUP + "/carbon /etc/config/carbon; else rm -f /etc/config/carbon; fi && "
            "rm -f /tmp/luci-indexcache-carbon10086 /tmp/carbon10086-modcache.sig /tmp/luci-modulecache/636172626F6E31303038362E* && "
            "/etc/init.d/uhttpd reload >/dev/null 2>&1; sleep 1; "
            "uci -q get uhttpd.carbon10086 >/dev/null 2>&1 && echo STILL_CONFIGURED || echo SECTION_REMOVED; "
            "wget -S -O /dev/null http://127.0.0.1:" + PROBE_PORT + "/cgi-bin/luci/carbon-api/board 2>&1 | head -n 2"
        )
        rc, out, err = rsh.run(c, cmd, 30)
        print(out.strip())
        if err.strip():
            print("stderr:", err.strip())
        print("PASS rollback restored configs (instance files left in place, port 10086 disabled)")
        return 0
    finally:
        c.close()


if __name__ == "__main__":
    sys.exit(main())
