# -*- coding: utf-8 -*-
"""Copy the stock firmware assets required by the Carbon 10086 instance.

The private instance has its own docroot, so it needs local copies of a few
unmodified files that already ship with the NRadio firmware:

  * /www/luci-static/istore-ui            -> www/luci-static/istore-ui
  * /www/luci-static/nradio               -> www/luci-static/nradio
  * /www/luci-static/resources            -> www/luci-static/resources
  * /usr/lib/lua/luci/view/themes/nradio/{header,header_simple,footer,footer_simple}.htm
  * /usr/lib/lua/luci/view/sysauth.htm    -> themes/nradio/sysauth.htm (stock NRadio login)

These files belong to the firmware / their original authors and are NOT
redistributed in this repository. They are copied from your own device into
port/shared/ (git-ignored) once before preflight/deploy.

Usage:
    python port/sync_shared.py                   # pull from the router over SSH
    python port/sync_shared.py --from-root DIR   # copy from a local router rootfs copy
    python port/sync_shared.py --print           # only show what would be copied
"""
import io
import os
import shutil
import sys
import tarfile

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import rsh

SHARED = os.path.join(HERE, "shared")

# (source path on the router, destination path under port/shared/, kind)
COLLECT = [
    ("/www/luci-static/istore-ui", "www/luci-static/istore-ui", "dir"),
    ("/www/luci-static/nradio", "www/luci-static/nradio", "dir"),
    ("/www/luci-static/resources", "www/luci-static/resources", "dir"),
    ("/usr/lib/lua/luci/view/themes/nradio/header.htm", "usr/lib/lua/luci/view/themes/nradio/header.htm", "file"),
    ("/usr/lib/lua/luci/view/themes/nradio/header_simple.htm", "usr/lib/lua/luci/view/themes/nradio/header_simple.htm", "file"),
    ("/usr/lib/lua/luci/view/themes/nradio/footer.htm", "usr/lib/lua/luci/view/themes/nradio/footer.htm", "file"),
    ("/usr/lib/lua/luci/view/themes/nradio/footer_simple.htm", "usr/lib/lua/luci/view/themes/nradio/footer_simple.htm", "file"),
    ("/usr/lib/lua/luci/view/sysauth.htm", "usr/lib/lua/luci/view/themes/nradio/sysauth.htm", "file"),
]


def is_junk(rel):
    base = rel.rsplit("/", 1)[-1]
    if base in (".DS_Store", "Thumbs.db") or base.startswith("._"):
        return True
    if base.endswith(("~", ".bak", ".swp", ".swo", ".orig", ".rej", ".tmp")):
        return True
    if ".broken" in base or base.startswith("#"):
        return True
    return False


def _safe_rel(rel):
    rel = rel.replace("\\", "/").lstrip("/")
    parts = [p for p in rel.split("/") if p not in ("", ".")]
    if any(p == ".." for p in parts):
        raise ValueError("unsafe path: " + rel)
    return "/".join(parts)


def _write(staging, dst_rel, data, stats):
    dst_rel = _safe_rel(dst_rel)
    out = os.path.join(staging, dst_rel.replace("/", os.sep))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "wb") as f:
        f.write(data)
    stats["files"] += 1
    stats["bytes"] += len(data)


def _extract_tar_dir(data, src, dst, staging, stats):
    want = src.lstrip("/").rstrip("/") + "/"
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tf:
        for m in tf.getmembers():
            name = _safe_rel(m.name)
            if not m.isfile():
                if m.name not in (want.rstrip("/"),) and not m.isdir():
                    print("  skip non-regular entry:", m.name)
                continue
            if not name.startswith(want):
                print("  skip unexpected entry:", m.name)
                continue
            inner = name[len(want):]
            if is_junk(inner):
                stats["skipped"] += 1
                continue
            fh = tf.extractfile(m)
            _write(staging, dst + "/" + inner, fh.read(), stats)


def sync_from_remote(staging):
    c = rsh.connect()
    try:
        for src, dst, kind in COLLECT:
            stats = {"files": 0, "bytes": 0, "skipped": 0}
            if kind == "dir":
                rc, data, err = rsh.run_bytes(c, "tar -C / -czf - " + src.lstrip("/"), 300)
                if rc != 0 or not data:
                    print("MISSING  %-55s %s" % (src, err.strip()[:80]))
                    continue
                _extract_tar_dir(data, src, dst, staging, stats)
            else:
                rc, data, err = rsh.run_bytes(c, "cat " + src, 60)
                if rc != 0 or not data:
                    print("MISSING  %-55s %s" % (src, err.strip()[:80]))
                    continue
                _write(staging, dst, data, stats)
            print("OK       %-55s -> %s (%d files, %d bytes, %d junk skipped)" % (src, dst, stats["files"], stats["bytes"], stats["skipped"]))
    finally:
        c.close()


def sync_from_root(root, staging):
    for src, dst, kind in COLLECT:
        stats = {"files": 0, "bytes": 0, "skipped": 0}
        full = os.path.join(root, src.lstrip("/").replace("/", os.sep))
        if kind == "dir":
            if not os.path.isdir(full):
                print("MISSING  %-55s %s" % (src, full))
                continue
            for r, dirs, names in os.walk(full):
                dirs.sort()
                for n in sorted(names):
                    fp = os.path.join(r, n)
                    if not os.path.isfile(fp):
                        continue
                    inner = os.path.relpath(fp, full).replace(os.sep, "/")
                    if is_junk(inner):
                        stats["skipped"] += 1
                        continue
                    with open(fp, "rb") as f:
                        _write(staging, dst + "/" + inner, f.read(), stats)
        else:
            if not os.path.isfile(full):
                print("MISSING  %-55s %s" % (src, full))
                continue
            with open(full, "rb") as f:
                _write(staging, dst, f.read(), stats)
        print("OK       %-55s -> %s (%d files, %d bytes, %d junk skipped)" % (src, dst, stats["files"], stats["bytes"], stats["skipped"]))


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    if "--print" in argv:
        for src, dst, kind in COLLECT:
            print("%-6s %-55s -> %s" % (kind, src, dst))
        return 0
    staging = SHARED + ".tmp"
    shutil.rmtree(staging, ignore_errors=True)
    os.makedirs(staging)
    try:
        if "--from-root" in argv:
            idx = argv.index("--from-root")
            if idx + 1 >= len(argv):
                print("usage: sync_shared.py --from-root DIR")
                return 2
            sync_from_root(argv[idx + 1], staging)
        else:
            sync_from_remote(staging)
    except Exception as e:
        print("FAIL sync_shared:", e)
        shutil.rmtree(staging, ignore_errors=True)
        return 1

    # Swap the staging directory in even when some sources were missing, so the
    # user can inspect what was found; instance_tree.py validates completeness.
    shutil.rmtree(SHARED, ignore_errors=True)
    os.rename(staging, SHARED)

    sys.path.insert(0, HERE)
    import instance_tree
    files = instance_tree.collect()
    errors = instance_tree.validate(files)
    missing_shared = [r for r in instance_tree.REQUIRED_SHARED if r not in files]
    shared_count = sum(len(fs) for _, _, fs in os.walk(SHARED))
    print("shared cache: %d files in port/shared/" % shared_count)
    if missing_shared:
        print("WARNING: required stock assets still missing (%d), e.g. %s" % (len(missing_shared), missing_shared[0]))
        print("         Make sure this is an NRadio HC-WT9500 / iStoreOS-style firmware with the NRadio theme installed,")
        print("         or pass --from-root with a full copy of the router filesystem.")
        return 1
    print("PASS shared assets ready (instance tree: %d files)" % len(files))
    return 0


if __name__ == "__main__":
    sys.exit(main())
