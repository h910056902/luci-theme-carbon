# -*- coding: utf-8 -*-
"""Assemble the complete carbon10086 instance tree.

The standalone instance needs a full private docroot, so the deployed tree is a
union of two sources:

  port/shared/    unmodified stock firmware assets copied from your own router
                  (iStore UI CSS, stock NRadio theme, LuCI resources and the
                  stock NRadio theme/login views). Git-ignored; run
                  ``python port/sync_shared.py`` once to populate it.
  port/instance/  the tracked port overlay: the private wrapper, private Lua
                  modules/views/models and Carbon assets, including a pinned
                  snapshot of the upstream Carbon theme files the port was
                  validated against.

``preflight.py`` and ``deploy_carbon10086.py`` both build their upload tarball
through :func:`build_tar`, so the previewed tree and the deployed tree are the
same file set.
"""
import io
import os
import sys
import tarfile

HERE = os.path.dirname(os.path.abspath(__file__))
INSTANCE = os.path.join(HERE, "instance")
SHARED = os.path.join(HERE, "shared")

# Files that must be present in the merged tree. The first block comes from the
# overlay/upstream snapshot, the second block proves the stock asset cache is synced.
REQUIRED_OVERLAY = [
    "www/index.html",
    "www/cgi-bin/luci",
    "www/luci-static/carbon/carbon.css",
    "www/luci-static/carbon/carbon.js",
    "www/luci-static/carbon/carbon-luci.js",
    "www/luci-static/carbon/carbon-10086.css",
    "www/luci-static/carbon/topology.js",
    "www/luci-static/carbon/logo.svg",
    "www/luci-static/carbon/wireless.css",
    "www/luci-static/carbon/wireless.js",
    "www/luci-static/carbon/hosts.css",
    "www/luci-static/carbon/hosts.js",
    "www/luci-static/carbon/i18n/zh-cn.js",
    "www/luci-static/carbon/i18n/carbon10086-zh-cn.js",
    "usr/share/carbon/version",
    "usr/lib/lua/carbon10086/api.lua",
    "usr/lib/lua/carbon10086/data.lua",
    "usr/lib/lua/carbon10086/json.lua",
    "usr/lib/lua/carbon10086/logs.lua",
    "usr/lib/lua/carbon10086/names.lua",
    "usr/lib/lua/carbon10086/settings.lua",
    "usr/lib/lua/carbon10086/topology.lua",
    "usr/lib/lua/carbon10086/util.lua",
    "usr/lib/lua/carbon10086/wireless.lua",
    "usr/lib/lua/luci/view/themes/carbon/header.htm",
    "usr/lib/lua/luci/view/themes/carbon/header_simple.htm",
    "usr/lib/lua/luci/view/themes/carbon/footer.htm",
    "usr/lib/lua/luci/view/themes/carbon/footer_simple.htm",
    "usr/lib/lua/luci/view/carbon/settings.htm",
    "usr/lib/lua/luci/view/carbon/theme.htm",
    "usr/lib/lua/luci/view/carbon/logview.htm",
    "usr/lib/lua/luci/view/carbon/diagnostics.htm",
    "usr/lib/lua/luci/view/sysauth.htm",
    "usr/lib/lua/luci/view/indexer.htm",
    "usr/lib/lua/luci/view/admin_status/index.htm",
    "usr/lib/lua/luci/view/admin_status/kp_procmgr.htm",
    "usr/lib/lua/luci/view/admin_network/wifi_overview.htm",
    "usr/lib/lua/luci/model/cbi/admin_network/wifi.lua",
    "usr/lib/lua/luci/model/cbi/admin_system/crontab.lua",
]

REQUIRED_SHARED = [
    "www/luci-static/istore-ui/ios-tokens.css",
    "www/luci-static/nradio/css/nradio.min.css",
    "www/luci-static/nradio/js/jquery.min.js",
    "www/luci-static/resources/cbi.js",
    "www/luci-static/resources/luci.js",
    "usr/lib/lua/luci/view/themes/nradio/header.htm",
    "usr/lib/lua/luci/view/themes/nradio/header_simple.htm",
    "usr/lib/lua/luci/view/themes/nradio/footer.htm",
    "usr/lib/lua/luci/view/themes/nradio/footer_simple.htm",
    "usr/lib/lua/luci/view/themes/nradio/sysauth.htm",
]

# Uploaded custom logos live on the router only and must never be overwritten by a deploy.
SKIP_ON_DEPLOY = ("www/luci-static/carbon/custom/logo.svg",)


def _walk(base):
    if not os.path.isdir(base):
        return
    for root, dirs, names in os.walk(base):
        dirs.sort()
        for name in sorted(names):
            full = os.path.join(root, name)
            if not os.path.isfile(full):
                continue
            rel = os.path.relpath(full, base).replace(os.sep, "/")
            yield rel, full


def collect(include_shared=True):
    """Return an ordered dict-like mapping rel -> local path (overlay wins)."""
    files = {}
    if include_shared:
        for rel, full in _walk(SHARED):
            files[rel] = full
    for rel, full in _walk(INSTANCE):
        files[rel] = full
    return files


def validate(files=None, include_shared=True):
    """Return a list of human-readable problems (empty list means the tree is complete)."""
    if files is None:
        files = collect(include_shared=include_shared)
    errors = []
    for rel in REQUIRED_OVERLAY:
        if rel not in files:
            errors.append("missing overlay/upstream file: " + rel)
    if include_shared:
        missing_shared = [rel for rel in REQUIRED_SHARED if rel not in files]
        if missing_shared:
            errors.append(
                "stock firmware assets are missing (%d required files, e.g. %s). "
                "Run `python port/sync_shared.py` (or copy them from a router rootfs with "
                "`--from-root DIR`) to populate port/shared/." % (len(missing_shared), missing_shared[0])
            )
    return errors


def build_tar(skip_custom_logo=True):
    """Build the deployment tarball in memory. Raises RuntimeError if incomplete."""
    files = collect()
    errors = validate(files)
    if errors:
        raise RuntimeError("; ".join(errors))
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w") as tf:
        for rel in sorted(files):
            if skip_custom_logo and rel in SKIP_ON_DEPLOY:
                continue
            full = files[rel]
            ti = tf.gettarinfo(full, arcname=rel)
            ti.uid = 0
            ti.gid = 0
            ti.uname = "root"
            ti.gname = "root"
            ti.mode = 0o755 if rel == "www/cgi-bin/luci" else 0o644
            with open(full, "rb") as fh:
                tf.addfile(ti, fh)
    return buf.getvalue()


def extract_to(dest):
    """Write the assembled tree to ``dest`` (used for local inspection/tests)."""
    files = collect()
    errors = validate(files)
    if errors:
        raise RuntimeError("; ".join(errors))
    for rel, full in sorted(files.items()):
        out = os.path.join(dest, rel.replace("/", os.sep))
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(full, "rb") as src, open(out, "wb") as dst:
            dst.write(src.read())
        if rel == "www/cgi-bin/luci":
            os.chmod(out, 0o755)
    return len(files)


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    files = collect()
    instance_set = set(r for r, _ in _walk(INSTANCE))
    overlay_only = [rel for rel in files if rel in instance_set]
    shared_only = [rel for rel in files if rel not in instance_set]
    if "--list" in argv:
        for rel in sorted(files):
            print(rel)
        return 0
    if "--extract" in argv:
        idx = argv.index("--extract")
        if idx + 1 >= len(argv):
            print("usage: instance_tree.py --extract DIR")
            return 2
        dest = argv[idx + 1]
        if os.path.isdir(dest) and os.listdir(dest) and "--force" not in argv:
            print("refusing to extract into non-empty directory (add --force):", dest)
            return 2
        n = extract_to(dest)
        print("extracted %d files -> %s" % (n, dest))
        return 0
    errors = validate(files)
    print("instance files (overlay + pinned upstream): %d" % len(overlay_only))
    print("shared files  : %d" % len(shared_only))
    print("total files   : %d" % len(files))
    if errors:
        for e in errors:
            print("ERROR:", e)
        return 1
    print("OK instance tree is complete")
    return 0


if __name__ == "__main__":
    sys.exit(main())
