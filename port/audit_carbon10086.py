# -*- coding: utf-8 -*-
"""Crawl every visible admin menu page of the 10086 instance and report failures."""
import http.client
import json
import os
import re
import sys
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import portcfg

HOST, PORT = portcfg.HTTP_HOST or "", portcfg.HTTP_PORT
if not HOST:
    raise SystemExit("CARBON_HOST is not set. Copy port/.env.example to port/.env or export CARBON_HOST.")
sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def request(method, path, body=None, headers=None, cookie=None, timeout=40):
    conn = http.client.HTTPConnection(HOST, PORT, timeout=timeout)
    h = dict(headers or {})
    if cookie:
        h["Cookie"] = cookie
    if isinstance(body, str):
        body = body.encode("utf-8")
    conn.request(method, path, body=body, headers=h)
    r = conn.getresponse()
    data = r.read()
    hs = r.getheaders()
    conn.close()
    return r.status, hs, data.decode("utf-8", "replace")


st, hs, html = request("POST", "/cgi-bin/luci/admin/status/overview",
                       urllib.parse.urlencode({"luci_username": portcfg.LUCI_USER, "luci_password": portcfg.LUCI_PASSWORD}),
                       {"Content-Type": "application/x-www-form-urlencoded"})
sc = ";".join(v for k, v in hs if k.lower() == "set-cookie")
tok = re.search(r"carbon10086_sysauth=([a-f0-9]+)", sc).group(1)
ck = "carbon10086_sysauth=" + tok

st, hs, html = request("GET", "/cgi-bin/luci/admin/status/overview", cookie=ck)
m = re.search(r"window\.CARBON_BOOT = (\{.*?\});</script>", html, re.S)
boot = json.loads(m.group(1))
menu = boot["menu"]


def walk(node, base):
    out = []
    for ch in node.get("children") or []:
        path = base + "/" + ch["name"]
        kids = ch.get("children") or []
        if kids:
            out.extend(walk(ch, path))
        else:
            out.append((path, ch["title"]))
    return out


routes = walk(menu, "")
print("routes:", len(routes))

assets = {}
bad_routes = []
for path, title in routes:
    if path.endswith("/logout"):
        continue
    url = "/cgi-bin/luci" + path
    try:
        st, hs, body = request("GET", url, cookie=ck, timeout=50)
    except Exception as e:
        bad_routes.append((path, "EXC " + str(e)))
        continue
    flags = []
    if st != 200:
        flags.append("HTTP %s" % st)
    low = body.lower()
    for marker in ["fatal:", "stack traceback", "failed to load template", "no page is registered",
                   "unable to dispatch", "failed to execute dispatcher", "error while parsing template",
                   "lua error", "attempt to index", "attempt to call"]:
        if marker in low:
            flags.append("marker=" + marker)
    # cbi/legacy pages must still be wrapped by the Carbon shell
    is_redirect = st in (301, 302, 303, 307, 308)
    if not is_redirect and 'class="cb-app"' not in body and "cb-login-card" not in body:
        flags.append("no-shell")
    if flags:
        bad_routes.append((path, "; ".join(flags), title, body[:300].replace("\n", " ")))
    # collect /luci-static asset references
    for ref in re.findall(r'(?:src|href)="(/luci-static/[^"?#]+)', body):
        if "/custom/logo." in ref or "%" in ref:
            continue  # JS fallback path / String.format template, not a literal request
        assets.setdefault(ref, set()).add(path)
    for ref in re.findall(r"['\"](/luci-static/[A-Za-z0-9._/-]+)['\"]", body):
        if "%" in ref or "/custom/logo." in ref or ref.endswith("/icons/wifi_big"):
            continue  # JS String.format template or concatenated icon path
        assets.setdefault(ref, set()).add(path)
    print("%-3s %-55s %7d %s %s" % (st, path, len(body), "SHELL" if 'class="cb-app"' in body else ("LOGIN" if "cb-login-card" in body else "NO-SHELL"), ("FLAGS " + "; ".join(flags)) if flags else ""))

print("\n== bad routes:", len(bad_routes))
for b in bad_routes:
    print(" ", b)

print("\n== static assets referenced:", len(assets))
bad_assets = []
for ref in sorted(assets):
    st, hs, data = request("GET", ref)
    if st != 200:
        bad_assets.append((ref, st, sorted(assets[ref])[:3]))
    print("%-3s %s  <- %s" % (st, ref, ",".join(sorted(assets[ref])[:3])))
print("bad assets:", len(bad_assets))
for b in bad_assets:
    print(" ", b)
