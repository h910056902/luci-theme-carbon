# -*- coding: utf-8 -*-
"""End-to-end verification for the private Carbon LuCI instance.

Connection settings come from port/.env or CARBON_* environment variables
(see port/.env.example).  The reference-device assertions (hostname, model, LAN
IP, a few client MACs) describe the author's HC-WT9500 baseline; adjust them
when using the script on a different router.
"""
import base64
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

HOST = portcfg.HTTP_HOST or ""
PORT = portcfg.HTTP_PORT
ORIGIN = "http://%s:%d" % (HOST, PORT)
if not HOST:
    raise SystemExit("CARBON_HOST is not set. Copy port/.env.example to port/.env or export CARBON_HOST.")
PNG_1X1 = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
)

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

RESULTS = []


def check(name, cond, detail=""):
    RESULTS.append((name, bool(cond), detail))
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(detail)[:240]) if detail and not cond else ""))
    return bool(cond)


def req(method, path, body=None, headers=None, cookie=None, host=HOST, port=PORT, raw=False):
    conn = http.client.HTTPConnection(host, port, timeout=40)
    h = dict(headers or {})
    url = path
    b = body
    if isinstance(b, str) and not raw:
        b = b.encode("utf-8")
    if isinstance(b, (dict, list)) and not raw:
        b = json.dumps(b).encode("utf-8")
        h.setdefault("Content-Type", "application/json")
        h.setdefault("X-Requested-With", "XMLHttpRequest")
    if cookie:
        h["Cookie"] = cookie
    try:
        conn.request(method, url, body=b, headers=h)
        r = conn.getresponse()
        data = r.read()
        return r.status, r.getheaders(), data.decode("utf-8", "replace"), data
    finally:
        conn.close()


def get(path, cookie=None, headers=None):
    return req("GET", path, headers=headers, cookie=cookie)


def api_get(ep, tok):
    st, hs, txt, raw = get("/cgi-bin/luci/carbon-api/" + ep, cookie="carbon10086_sysauth=" + tok)
    try:
        return st, json.loads(txt)
    except Exception:
        return st, txt


def api_post(ep, body, tok, extra_headers=None):
    h = {"Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest", "Origin": ORIGIN}
    if extra_headers:
        h.update(extra_headers)
    st, hs, txt, raw = req("POST", "/cgi-bin/luci/carbon-api/" + ep, body=body,
                           headers=h, cookie="carbon10086_sysauth=" + tok)
    try:
        return st, json.loads(txt)
    except Exception:
        return st, txt


def login(password=None):
    if password is None:
        password = portcfg.LUCI_PASSWORD
    body = urllib.parse.urlencode({"luci_username": portcfg.LUCI_USER, "luci_password": password})
    st, hs, txt, raw = req("POST", "/cgi-bin/luci/admin/status/overview", body=body,
                           headers={"Content-Type": "application/x-www-form-urlencoded"})
    cookies = [v for k, v in hs if k.lower() == "set-cookie"]
    tok = None
    for c in cookies:
        m = re.search(r"carbon10086_sysauth=([a-f0-9]+)", c)
        if m:
            tok = m.group(1)
    return st, hs, txt, tok, cookies


def cleanup(tok):
    if not tok:
        return
    for ep, body in [
        ("dashboard-reset", {"action": "reset"}),
        ("simple-menu-reset", {"action": "reset"}),
        ("device-names-reset", {}),
        ("logo-reset", {}),
        ("settings-set", {"default_home": False, "content_width": "standard"}),
        ("language-set", {"lang": "auto"}),
    ]:
        try:
            api_post(ep, body, tok)
        except Exception:
            pass


def main():
    initial_cookie = "carbon10086_sysauth="
    # ---- 1. anonymous / login page ----
    st, hs, txt, raw = get("/cgi-bin/luci/")
    loc = dict((k.lower(), v) for k, v in hs).get("location", "")
    check("root index redirects to overview", st == 302 and "/cgi-bin/luci/admin/status/overview" in loc, (st, loc))

    # direct hit on the port root must hand the browser to LuCI, not a uhttpd directory listing
    st, hs, txt, raw = get("/")
    check("docroot root serves redirect page to LuCI",
          st == 200 and 'url=/cgi-bin/luci/admin/status/overview' in txt and "Index of /" not in txt, (st, txt[:80]))

    st, hs, txt, raw = get("/cgi-bin/luci/admin/status/overview")
    check("anonymous overview -> 403 login card",
          st == 403 and "cb-login-card" in txt and "cb-login" in txt and 'name="luci_password"' in txt
          and "/luci-static/carbon/carbon.css" in txt, (st, len(txt)))
    check("login page skips carbon-luci glue", "carbon-luci.js" not in txt and "cb-app" not in txt)
    check("login page has language + appearance switches",
          'id="cb-login-lang"' in txt and 'id="cb-login-appearance"' in txt and 'value="zh_cn"' in txt
          and 'value="dark"' in txt and "cb-login-controls" in txt)

    # anonymous login-page language switch endpoint (stock admin/syslang, no auth required)
    st, hs, langre, raw = req("POST", "/cgi-bin/luci/admin/syslang", body="lang=zh_cn",
                              headers={"Content-Type": "application/x-www-form-urlencoded"})
    st2, hs2, txt_zh, raw = get("/cgi-bin/luci/admin/status/overview", headers={"Accept-Language": "en-US,en;q=0.9"})
    check("login page language switch via syslang works",
          st == 200 and "success" in langre and st2 == 403 and '<html lang="zh-cn"' in txt_zh
          and "i18n/zh-cn.js" in txt_zh and 'value="zh_cn" selected' in txt_zh, (st, st2, langre[:80]))
    st, hs, langre, raw = req("POST", "/cgi-bin/luci/admin/syslang", body="lang=auto",
                              headers={"Content-Type": "application/x-www-form-urlencoded"})
    st, hs, txt_en, raw = get("/cgi-bin/luci/admin/status/overview", headers={"Accept-Language": "en-US,en;q=0.9"})
    check("login language restored to auto", st == 403 and "success" in langre and '<html lang="en"' in txt_en, (st, langre[:80]))

    st, hs, txt, tok, cookies = login("wrong-password")
    check("wrong password stays on login with error", st == 403 and "cb-login-card" in txt and "alert-message" in txt and tok is None, (st, cookies))

    # ---- 2. login success + cookie rename ----
    st, hs, txt, tok, cookies = login()
    check("login POST -> 200 app shell", st == 200 and bool(tok), (st, cookies))
    check("login cookie renamed to carbon10086_sysauth", any(c.startswith("carbon10086_sysauth=") for c in cookies)
          and not any(c.startswith("sysauth=") for c in cookies), cookies)
    check("cookie path scoped to /cgi-bin/luci/", all("path=/cgi-bin/luci/" in c for c in cookies if "carbon10086_sysauth" in c), cookies)
    check("app shell markers", all(x in txt for x in ['class="cb-app"', 'id="cb-sidebar"', 'id="view"', 'id="tabmenu"',
                                                      "window.CARBON_BOOT", "/luci-static/carbon/carbon-luci.js?v=20261229e",
                                                      'data-page="admin-status-overview"', 'data-default-home="0"']))
    check("boot menu has admin tree only", '"name":"admin"' in txt and '"name":"nradio"' not in txt and '"name":"carbon-update"' in txt and '"name":"admin","title":"Administration"' in txt)
    check("Argon config hidden in Carbon menu, theme switch present",
          '"name":"argon-config"' not in txt and '"name":"carbon-theme"' in txt)
    check("Carbon menu hides duplicate reset and legacy processes entries",
          '"name":"reset"' not in txt and '"name":"processes"' not in txt
          and '"name":"procmgr"' in txt and '"name":"flash"' in txt)
    ck = "carbon10086_sysauth=" + tok

    st, hs, txt2, raw = get("/cgi-bin/luci/admin/status/overview", cookie="sysauth=" + tok + "; carbon10086_sysauth=" + tok)
    check("incoming sysauth is stripped, carbon10086 cookie wins", st == 200 and 'class="cb-app"' in txt2, st)
    st, hs, txt3, raw = get("/cgi-bin/luci/admin/status/overview", cookie="sysauth=" + tok)
    check("sysauth-only cookie is not accepted on 10086", st == 403 and "cb-login-card" in txt3, st)
    st, hs, txt4, raw = get("/cgi-bin/luci/admin/status/overview", cookie="carbon10086_sysauth=deadbeef")
    check("invalid session cookie -> 403", st == 403 and "cb-login-card" in txt4, st)

    st, hs, txt, raw = get("/cgi-bin/luci/", cookie=ck)
    loc = dict((k.lower(), v) for k, v in hs).get("location", "")
    check("authenticated index redirect", st == 302 and "/cgi-bin/luci/admin/status/overview" in loc, (st, loc))

    # ---- 3. API auth / CSRF ----
    st, hs, txt, raw = get("/cgi-bin/luci/carbon-api/board")
    check("API without cookie -> 403 denied", st == 403 and json.loads(txt).get("error") == "denied", (st, txt[:120]))
    st, hs, txt, raw = req("POST", "/cgi-bin/luci/carbon-api/device-names-reset", body={"x": 1},
                           headers={"Content-Type": "application/json"}, cookie=ck)
    check("API POST without Origin/Referer -> 403", st == 403 and json.loads(txt).get("error") == "denied", (st, txt[:120]))
    st, hs, txt, raw = req("POST", "/cgi-bin/luci/carbon-api/device-names-reset", body={"x": 1},
                           headers={"Content-Type": "application/json", "Origin": "http://evil.example"}, cookie=ck)
    check("API POST cross-origin -> 403", st == 403 and json.loads(txt).get("error") == "denied", (st, txt[:120]))
    st, hs, txt, raw = get("/cgi-bin/luci/carbon-api/does-not-exist", cookie=ck)
    check("API unknown endpoint -> 404", st == 404 and json.loads(txt).get("error") == "not_found", st)

    # ---- 4. API GET endpoints ----
    def g(ep):
        st, data = api_get(ep, tok)
        check("GET api/" + ep + " 200", st == 200, (st, str(data)[:120]))
        return data

    board = g("board")
    check("board hostname/model", isinstance(board, dict) and board.get("hostname") == "nradio.in" and board.get("model") == "HC-WT9500")

    info = g("info")
    check("info memory/load from proc", isinstance(info, dict) and isinstance(info.get("memory"), dict)
          and info["memory"].get("total", 0) > 0 and "available" in info["memory"] and isinstance(info.get("load"), list) and len(info["load"]) == 3)

    cpu = g("cpu-stat")
    check("cpu-stat is raw proc text", isinstance(cpu, str) and cpu.startswith("cpu ") and "cpu0 " in cpu)

    ifs = g("interfaces")
    ok_if = isinstance(ifs, list) and len(ifs) >= 5
    if ok_if:
        names = {i.get("interface") for i in ifs}
        ok_if = {"cpe", "cpe_4", "cpe_6", "lan", "loopback"} <= names and all(
            isinstance(i.get("route"), list) and isinstance(i.get("ipv4-address"), list)
            and isinstance(i.get("ipv6-address"), list) and isinstance(i.get("dns-server"), list)
            and isinstance((i.get("inactive") or {}).get("route"), list) for i in ifs)
    check("interfaces arrays preserved (route/ipv4/ipv6/dns/inactive)", ok_if, str(ifs)[:160])
    if isinstance(ifs, list):
        lan = [i for i in ifs if i.get("interface") == "lan"][0]
        check("lan interface content", lan.get("l3_device") == "br-lan" and lan.get("up") is True
              and lan.get("data") == {} and lan["ipv4-address"] and lan["ipv4-address"][0].get("address") == "192.168.66.1")

    devs = g("all-devices")
    br = devs.get("br-lan", {}) if isinstance(devs, dict) else {}
    check("all-devices br-lan bridge shape",
          br.get("devtype") == "bridge" and isinstance(br.get("bridge-members"), list) and len(br["bridge-members"]) >= 5
          and isinstance(br.get("statistics"), dict) and isinstance(br["statistics"].get("rx_bytes"), int)
          and isinstance(br.get("link-supported"), list) and "rai0" in br["bridge-members"])
    rai = devs.get("rai0", {}) if isinstance(devs, dict) else {}
    check("all-devices rai0 wlan with stats", rai.get("devtype") == "wlan" and rai.get("statistics", {}).get("rx_bytes", 0) > 0)

    dst = g("dev-stats?dev=br-lan")
    check("dev-stats br-lan returns statistics", isinstance(dst, dict) and isinstance(dst.get("rx_bytes"), int) and isinstance(dst.get("tx_bytes"), int))
    st, missing = api_get("dev-stats?dev=no_such_dev&alt=", tok)
    check("dev-stats unknown -> null", st == 200 and missing is None, missing)

    tw = g("topology-wired")
    hosts = tw.get("hosts") if isinstance(tw, dict) else None
    check("topology-wired FDB hosts", isinstance(tw, dict) and tw.get("crowded") is False and isinstance(hosts, list) and len(hosts) >= 1
          and all(isinstance(h.get("mac"), str) and re.match(r"^[0-9a-f:]{17}$", h["mac"]) and h.get("bridge") == "br-lan" and isinstance(h.get("port"), str) for h in hosts),
          str(tw)[:200])

    tr = g("topology-routes")
    routes = tr.get("routes") if isinstance(tr, dict) else None
    check("topology-routes v4/v6 default", isinstance(routes, list) and any(r.get("family") == 4 and r.get("dev") == "eth3" for r in routes)
          and any(r.get("family") == 6 and r.get("dev") == "eth3" and r.get("metric") == 512 for r in routes), str(tr)[:200])

    nd = g("net-devices")
    check("net-devices flags/stats", isinstance(nd, dict) and isinstance(nd.get("br-lan"), dict)
          and nd["br-lan"].get("flags", {}).get("up") is True and isinstance(nd["br-lan"].get("stats", {}).get("rx_bytes"), int)
          and nd.get("lo", {}).get("flags", {}).get("loopback") is True)

    leases = g("leases")
    check("leases dhcp_leases array", isinstance(leases, dict) and isinstance(leases.get("dhcp_leases"), list) and len(leases["dhcp_leases"]) >= 3
          and all(k in leases["dhcp_leases"][0] for k in ("macaddr", "ipaddr")) and isinstance(leases.get("dhcp6_leases"), list)
          and any(l.get("macaddr") == "c2:97:80:ad:4a:e2" and l.get("hostname") == "QXS-W00" for l in leases["dhcp_leases"]))

    wl = g("wireless")
    r0 = wl.get("radio0", {}) if isinstance(wl, dict) else {}
    r1 = wl.get("radio1", {}) if isinstance(wl, dict) else {}
    r0i = {i.get("ifname"): i for i in (r0.get("interfaces") or [])}
    r1i = {i.get("ifname"): i for i in (r1.get("interfaces") or [])}
    check("wireless radios live iw info",
          r0.get("up") is True and r1.get("up") is True
          and r0.get("iwinfo", {}).get("channel") == 13 and r0.get("iwinfo", {}).get("frequency") == 2472
          and r1.get("iwinfo", {}).get("channel") == 52 and r1.get("iwinfo", {}).get("frequency") == 5260
          and r0i.get("ra0", {}).get("config", {}).get("mode") == "ap" and r0i.get("ra0", {}).get("iwinfo", {}).get("channel") == 13
          and r1i.get("rai0", {}).get("config", {}).get("ssid") == "@NRadio-42FA-5G"
          and r0i.get("ra1", {}).get("config", {}).get("disabled") == "1", str(wl)[:200])
    check("wireless does not leak Wi-Fi keys", '"key"' not in json.dumps(wl) and "12345678" not in json.dumps(wl))

    hh = g("host-hints")
    check("host-hints includes LAN clients", isinstance(hh, dict) and hh.get("C2:97:80:AD:4A:E2", {}).get("ipv4") == "192.168.66.166")

    dn = g("device-names")
    check("device-names empty shape", dn == {"count": 0, "devices": {}, "max": 256}, dn)

    stt = g("stations?devs=ra0,rai0")
    check("stations rai0 has clients", isinstance(stt, list) and len(stt) >= 2
          and all(isinstance(s.get("mac"), str) and s.get("ifname") in ("ra0", "rai0") and isinstance(s.get("signal"), int) for s in stt),
          str(stt)[:180])
    st, empty_st = api_get("stations?devs=ra0", tok)
    check("stations ra0 returns empty array", st == 200 and empty_st == [], empty_st)

    nb = g("neighbors")
    check("neighbors raw arp text", isinstance(nb, str) and nb.startswith("IP address") and "192.168.66.166" in nb)

    ct = g("conntrack")
    check("conntrack [count,max]", isinstance(ct, list) and len(ct) == 2 and ct[0] and ct[1] and str(ct[0]).isdigit() and str(ct[1]).isdigit(), ct)

    temps = g("temperatures")
    check("temperatures thermal zones", isinstance(temps, list) and len(temps) >= 2
          and any(t.get("name") == "cpu-thermal" and 1000 < t.get("value", 0) < 200000 for t in temps)
          and all(1000 < t.get("value", 0) < 200000 for t in temps), temps)

    langs = g("languages")
    codes = [o.get("code") for o in (langs.get("options") or [])] if isinstance(langs, dict) else []
    check("languages options/selected", codes[:1] == ["en"] and "zh_cn" in codes and langs.get("selected") == "auto"
          and any(o.get("short") == "中" for o in langs["options"] if o.get("code") == "zh_cn"), langs)

    settings = g("settings")
    check("settings defaults", settings == {"default_home": False, "content_width": "standard", "dashboard_custom": False,
                                            "simple_menu_custom": False, "logo": "", "version": "1.2.6-r2"}, settings)

    # ---- 5. device names persistence ----
    st, r = api_post("device-name-set", {"mac": "C2:97:80:AD:4A:E2", "name": "  客厅   Apple  TV ", "type": "tv"}, tok)
    check("device-name-set add normalized", st == 200 and r.get("ok") is True and r.get("op") == "add"
          and r.get("mac") == "c2:97:80:ad:4a:e2" and r.get("entry") == {"name": "客厅 Apple TV", "type": "tv"} and r.get("count") == 1, r)
    st, dn2 = api_get("device-names", tok)
    check("device-names list persisted", dn2.get("count") == 1 and dn2.get("devices", {}).get("c2:97:80:ad:4a:e2") == {"name": "客厅 Apple TV", "type": "tv"}, dn2)
    st, r = api_post("device-name-set", {"mac": "c2:97:80:ad:4a:e2", "name": "客厅 Apple TV", "type": "tv"}, tok)
    check("device-name-set unchanged -> op none", r.get("ok") is True and r.get("op") == "none" and r.get("count") == 1, r)
    st, r = api_post("device-name-set", {"mac": "C2:97:80:AD:4A:E2", "name": "TV", "type": "auto"}, tok)
    check("device-name-set update clears type", r.get("ok") is True and r.get("op") == "set" and r.get("entry") == {"name": "TV"}, r)
    st, r = api_post("device-name-set", {"mac": "bad-mac", "name": "x", "type": ""}, tok)
    check("device-name-set invalid mac", st == 200 and r.get("ok") is False and r.get("error") == "invalid_mac", r)
    st, r = api_post("device-name-set", {"mac": "C2:97:80:AD:4A:E2", "name": "x", "type": "bogus"}, tok)
    check("device-name-set invalid type", r.get("ok") is False and r.get("error") == "invalid_type", r)
    st, r = api_post("device-name-set", {"mac": "C2:97:80:AD:4A:E2", "name": "bad\u0001name", "type": ""}, tok)
    check("device-name-set control char rejected", r.get("ok") is False and r.get("error") == "invalid_name", r)
    st, r = api_post("device-name-set", {"mac": "C2:97:80:AD:4A:E2", "name": "x" * 49, "type": ""}, tok)
    check("device-name-set too long rejected", r.get("ok") is False and r.get("error") == "name_too_long", r)
    st, r = api_post("device-name-set", {"mac": "C2:97:80:AD:4A:E2", "name": "", "type": ""}, tok)
    check("device-name-set empty deletes", r.get("ok") is True and r.get("op") == "delete" and r.get("entry") is None and r.get("count") == 0, r)
    st, dn3 = api_get("device-names", tok)
    check("device-names empty after delete", dn3.get("count") == 0 and dn3.get("devices") == {}, dn3)

    # ---- 6. dashboard layout persistence ----
    layout = {"action": "set", "hero": "1", "topology": "1", "sections": "topology monitor tiles details",
              "monitor": "traffic:auto resources", "tiles": "load devices connections", "details": "clients wireless"}
    st, r = api_post("dashboard-set", layout, tok)
    check("dashboard-set accepted", st == 200 and r.get("dashboard_custom") is True and r.get("hero") == "1"
          and r.get("sections") == "topology monitor tiles details" and r.get("monitor") == "traffic:auto resources"
          and r.get("tiles") == "load devices connections" and r.get("details") == "clients wireless", r)
    st, st_d = api_get("settings", tok)
    check("settings reports custom dashboard", st_d.get("dashboard_custom") is True, st_d)
    st, hs, html, raw = get("/cgi-bin/luci/admin/status/overview", cookie=ck)
    check("overview embeds data-dashboard", 'data-dashboard="hero=1;topology=1;sections=topology monitor tiles details;monitor=traffic:auto resources;tiles=load devices connections;details=clients wireless"' in html, "missing attr")
    st, r = api_post("dashboard-set", {"action": "set", "hero": "0", "topology": "0", "sections": "monitor tiles details",
                                       "monitor": "none", "tiles": "none", "details": "none"}, tok)
    check("dashboard-set rejects all-empty layout", r.get("error") == "invalid_dashboard", r)
    st, r = api_post("dashboard-set", {"action": "set", "hero": "1", "sections": "monitor tiles", "monitor": "none", "tiles": "none", "details": "none"}, tok)
    check("dashboard-set rejects wrong section count", r.get("error") == "invalid_dashboard", r)
    st, r = api_post("dashboard-reset", {"action": "reset"}, tok)
    st, st_d = api_get("settings", tok)
    check("dashboard-reset clears", r.get("ok") is True and r.get("dashboard_custom") is False and st_d.get("dashboard_custom") is False, (r, st_d))
    st, hs, html, raw = get("/cgi-bin/luci/admin/status/overview", cookie=ck)
    check("overview no data-dashboard after reset", "data-dashboard=" not in html)

    # ---- 7. simple menu persistence ----
    st, r = api_post("simple-menu-set", {"action": "set", "common": "status/overview network/network",
                                         "system": "system/carbon-update system/flash"}, tok)
    check("simple-menu-set accepted", st == 200 and r.get("ok") is True and r.get("simple_menu_custom") is True
          and r.get("common") == "status/overview network/network" and r.get("system") == "system/carbon-update system/flash", r)
    st, st_m = api_get("settings", tok)
    check("settings reports custom simple menu", st_m.get("simple_menu_custom") is True, st_m)
    st, hs, html, raw = get("/cgi-bin/luci/admin/status/overview", cookie=ck)
    check("overview embeds data-simple-menu", 'data-simple-menu="common=status/overview network/network;system=system/carbon-update system/flash"' in html)
    st, r = api_post("simple-menu-set", {"action": "set", "common": "status/overview none", "system": "system/reboot"}, tok)
    check("simple-menu-set rejects bad paths", r.get("error") == "invalid_simple_menu", r)
    st, r = api_post("simple-menu-set", {"action": "set", "common": "system/reboot", "system": "system/reboot"}, tok)
    check("simple-menu-set rejects duplicates", r.get("error") == "invalid_simple_menu", r)
    st, r = api_post("simple-menu-set", {"action": "set", "common": "logout", "system": "none"}, tok)
    check("simple-menu-set rejects logout", r.get("error") == "invalid_simple_menu", r)
    st, r = api_post("simple-menu-reset", {"action": "reset"}, tok)
    st, st_m = api_get("settings", tok)
    check("simple-menu-reset clears", r.get("ok") is True and r.get("simple_menu_custom") is False and st_m.get("simple_menu_custom") is False, (r, st_m))
    st, hs, html, raw = get("/cgi-bin/luci/admin/status/overview", cookie=ck)
    check("overview no data-simple-menu after reset", "data-simple-menu=" not in html)

    # ---- 8. settings (default home / content width) ----
    st, r = api_post("settings-set", {"default_home": True, "content_width": "full"}, tok)
    check("settings-set applied", r.get("ok") is True and r.get("default_home") is True and r.get("content_width") == "full", r)
    st, hs, html, raw = get("/cgi-bin/luci/admin/status/overview", cookie=ck)
    check("header reflects full width + default home",
          '<html lang="en" data-content-width="full">' in html and 'data-default-home="1"' in html, "missing attrs")
    st, r = api_post("settings-set", {"content_width": "bogus"}, tok)
    check("settings-set invalid width rejected", r.get("ok") is False and r.get("error") == "invalid_width", r)
    st, r = api_post("settings-set", {"default_home": False, "content_width": "standard"}, tok)
    st, hs, html, raw = get("/cgi-bin/luci/admin/status/overview", cookie=ck)
    check("header restored standard width", r.get("ok") is True and '<html lang="en">' in html and 'data-content-width' not in html and 'data-default-home="0"' in html, (r, html[:200]))

    # ---- 9. logo upload / reset ----
    st, hs, txt, raw = req("POST", "/cgi-bin/luci/carbon-api/logo-upload", body=PNG_1X1,
                           headers={"Content-Type": "application/octet-stream", "X-Requested-With": "XMLHttpRequest", "Origin": ORIGIN}, cookie=ck)
    r = json.loads(txt)
    check("logo-upload PNG accepted", st == 200 and r.get("ok") is True and re.match(r"^/luci-static/carbon/custom/logo\.png\?v=\d+$", r.get("logo", "")), r)
    logo_url = r.get("logo", "")
    st, hs, img, raw = get(logo_url)
    check("uploaded logo served", st == 200 and raw == PNG_1X1, (st, len(raw)))
    st, hs, html, raw = get("/cgi-bin/luci/admin/status/overview", cookie=ck)
    check("header uses custom logo", logo_url.split("?")[0] in html and 'rel="icon" href="' + logo_url in html and 'type="image/svg+xml"' not in html)
    st, hs, txt, raw = req("POST", "/cgi-bin/luci/carbon-api/logo-upload", body=b"not an image",
                           headers={"Content-Type": "application/octet-stream", "X-Requested-With": "XMLHttpRequest", "Origin": ORIGIN}, cookie=ck)
    r = json.loads(txt)
    check("logo-upload rejects non-image", r.get("ok") is False and r.get("error") == "logo_type", r)
    bad_svg = b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
    st, hs, txt, raw = req("POST", "/cgi-bin/luci/carbon-api/logo-upload", body=bad_svg,
                           headers={"Content-Type": "application/octet-stream", "X-Requested-With": "XMLHttpRequest", "Origin": ORIGIN}, cookie=ck)
    r = json.loads(txt)
    check("logo-upload rejects unsafe SVG", r.get("ok") is False and r.get("error") == "logo_unsafe", r)
    good_svg = b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#4f5bea"/></svg>'
    st, hs, txt, raw = req("POST", "/cgi-bin/luci/carbon-api/logo-upload", body=good_svg,
                           headers={"Content-Type": "application/octet-stream", "X-Requested-With": "XMLHttpRequest", "Origin": ORIGIN}, cookie=ck)
    r = json.loads(txt)
    check("logo-upload safe SVG accepted", r.get("ok") is True and re.match(r"^/luci-static/carbon/custom/logo\.svg\?v=\d+$", r.get("logo", "")), r)
    st, hs, img, raw = get("/luci-static/carbon/custom/logo.png")
    check("previous logo extension removed", st == 404, st)
    st, r = api_post("logo-reset", {}, tok)
    check("logo-reset clears", r.get("ok") is True and r.get("logo") == "", r)
    st, hs, html, raw = get("/cgi-bin/luci/admin/status/overview", cookie=ck)
    check("header back to default logo", 'href="/luci-static/carbon/logo.svg" type="image/svg+xml"' in html and "/custom/logo." not in html)

    # ---- 10. legacy CBI / status pages under Carbon ----
    for name, path, markers in [
        ("system overview CBI", "/cgi-bin/luci/admin/system/system",
         ['class="cb-app"', 'id="view"', "cbi-map", "cbi.submit", "/luci-static/resources/cbi.js", "/luci-static/resources/xhr.js", "jquery.min.js"]),
        ("admin password page (injected)", "/cgi-bin/luci/admin/system/admin",
         ['class="cb-app"', "cbi-map", "Router Password", "Dropbear"]),
        ("wireless config page", "/cgi-bin/luci/admin/network/wireless",
         ['class="cb-app"', 'id="view"', "cbi-map", 'id="cbi-cloudd"', 'id="cbi-cloudd-d0"',
          "wireless.css?v=20261231d", "wireless.js?v=20261231f", 'id="wifiDirtyNote"',
          "/admin/network/wireless/luci_overview"]),
        ("hostnames page", "/cgi-bin/luci/admin/network/hosts",
         ['class="cb-app"', 'id="view"', "cbi-map", 'id="cbi-dhcp"', 'id="cbi-dhcp-domain"',
          "cbi-section-table", "hosts.css?v=20261231b", "hosts.js?v=20261231b"]),
        ("system settings page", "/cgi-bin/luci/admin/system/carbon-update",
         ['class="cb-app"', "carbon-settings", "cs-default-home", "cs-logo-upload", "cs-version"]),
        ("realtime load page", "/cgi-bin/luci/admin/status/realtime/load",
         ['class="cb-app"', 'id="view"', '"dispatchpath":["admin","status","realtime","load"]', 'data-page="admin-status-realtime-load"']),
        ("flash alias page", "/cgi-bin/luci/admin/system/flash",
         ['class="cb-app"', 'id="view"', "flashops"]),
    ]:
        st, hs, page, raw = get(path, cookie=ck)
        missing = [m for m in markers if m not in page]
        check("legacy page " + name, st == 200 and not missing and "Fatal:" not in page and "stack traceback" not in page.lower(),
              (st, "missing=" + str(missing), page[:200]))
        if name == "wireless config page":
            check("wireless devcfg bypasses vendor linkage script", "bindHandlers" not in page and "wifiBwLinkage" not in page
                  and "nradio-adv-toggle wl-adv-toggle" in page and 'class="cbi-page-actions wl-actions-bar"' in page, page[:120])

    st, hs, page, raw = get("/cgi-bin/luci/admin/system/system", cookie=ck)
    check("CBI page still renders legacy status menu content", "status" in page and 'id="topmenu"' in page and "collapse" in page)

    st, hs, pr_txt, raw = get("/cgi-bin/luci/admin/status/processes", cookie=ck)
    loc = dict((k.lower(), v) for k, v in hs).get("location", "")
    check("legacy processes URL redirects to procmgr", st == 302 and "/cgi-bin/luci/admin/status/procmgr" in loc, (st, loc))

    # network diagnostics (private replacement for the missing firmware CBI model)
    st, hs, diag_page, raw = get("/cgi-bin/luci/admin/network/diagnostics", cookie=ck)
    check("diagnostics page renders in shell", st == 200 and 'class="cb-app"' in diag_page and "carbon-diagnostics" in diag_page
          and 'id="diag-target"' in diag_page and "stack traceback" not in diag_page.lower(), st)
    m_tok = re.search(r'name="token" value="([^"]+)"', diag_page)
    dtok = m_tok.group(1) if m_tok else ""
    form = urllib.parse.urlencode({"token": dtok, "method": "ping", "target": "127.0.0.1", "count": "1"})
    st, hs, diag_out, raw = req("POST", "/cgi-bin/luci/admin/network/diagnostics", body=form,
                                headers={"Content-Type": "application/x-www-form-urlencoded"}, cookie=ck)
    check("diagnostics ping executes", st == 200 and "127.0.0.1" in diag_out and ("ttl=" in diag_out or "bytes from" in diag_out)
          and "carbon-diagnostics" in diag_out, (st, diag_out[:200]))
    form = urllib.parse.urlencode({"token": dtok, "method": "ping", "target": "127.0.0.1;id", "count": "1"})
    st, hs, diag_bad, raw = req("POST", "/cgi-bin/luci/admin/network/diagnostics", body=form,
                                headers={"Content-Type": "application/x-www-form-urlencoded"}, cookie=ck)
    check("diagnostics rejects bad target", st == 200 and "alert-message error" in diag_bad and "Invalid target" in diag_bad, st)
    form = urllib.parse.urlencode({"token": "wrong", "method": "ping", "target": "127.0.0.1", "count": "1"})
    st, hs, diag_badtok, raw = req("POST", "/cgi-bin/luci/admin/network/diagnostics", body=form,
                                   headers={"Content-Type": "application/x-www-form-urlencoded"}, cookie=ck)
    check("diagnostics requires session token", st == 200 and "Invalid security token" in diag_badtok, st)

    # realtime wireless (Carbon live iwinfo view without fabricated noise) / traffic adaptations
    st, hs, wpage, raw = get("/cgi-bin/luci/admin/status/realtime/wireless", cookie=ck)
    check("realtime wireless uses live Carbon view", st == 200 and "carbon-rt-wireless" in wpage and "rtw-root" in wpage
          and "carbon-api/wireless" in wpage and "carbon-api/stations" in wpage and "-95" not in wpage
          and "stack traceback" not in wpage.lower(), st)
    st, hs, bpage, raw = get("/cgi-bin/luci/admin/status/realtime/bandwidth", cookie=ck)
    check("realtime traffic page defaults to br-lan", st == 200 and "?dev=br-lan" in bpage and 'cbi-tab"><a href="?dev=br-lan"' in bpage
          and "stack traceback" not in bpage.lower(), st)
    st, hs, bjson, raw = get("/cgi-bin/luci/admin/status/realtime/bandwidth_status/br-lan", cookie=ck)
    try:
        brows = json.loads(bjson)
    except Exception:
        brows = None
    check("realtime traffic status returns samples", st == 200 and isinstance(brows, list) and len(brows) >= 1, (st, bjson[:120]))
    st, hs, wl_over, raw = get("/cgi-bin/luci/admin/network/wireless/luci_overview", cookie=ck)
    check("legacy wireless overview hides invalid zero noise", st == 200 and "var noiseValid" in wl_over
          and "iw.noise < 0" in wl_over and "assoclist[j].noise < 0" in wl_over
          and 'id="iw-assoclist"' in wl_over and "wireless.js?v=20261231f" not in wl_over
          and "stack traceback" not in wl_over.lower(), (st, wl_over[:120]))
    st, hs, wl_r1, raw = get("/cgi-bin/luci/admin/network/wireless/radio1.network1", cookie=ck)
    check("wireless radio1 alias lands on Wi-Fi devcfg", st == 200 and 'id="cbi-cloudd-d0"' in wl_r1
          and "wireless.css?v=20261231d" in wl_r1 and "wireless.js?v=20261231f" in wl_r1
          and 'value="11be"' in wl_r1 and 'value="EHT160"' not in wl_r1
          and "cbi_init_wifi(" not in wl_r1 and "wifiBwLinkage" not in wl_r1
          and "bindHandlers" not in wl_r1 and 'id="wifiReset"' in wl_r1
          and "stack traceback" not in wl_r1.lower(), (st, wl_r1[:140]))
    st, hs, wl_r0, raw = get("/cgi-bin/luci/admin/network/wireless/radio0.network4", cookie=ck)
    check("wireless radio0 alias lands on Wi-Fi devcfg", st == 200 and 'id="cbi-cloudd-d0"' in wl_r0
          and "wireless.css?v=20261231d" in wl_r0 and "wireless.js?v=20261231f" in wl_r0
          and 'value="11be"' in wl_r0 and "EHT40" not in wl_r0 and "cbi_init_wifi(" not in wl_r0
          and "wifiBwLinkage" not in wl_r0 and "bindHandlers" not in wl_r0 and 'id="wifiReset"' in wl_r0
          and "stack traceback" not in wl_r0.lower(), (st, wl_r0[:140]))
    st, hs, extra_css, raw = get("/luci-static/carbon/carbon-10086.css?v=20261231c")
    check("private CSS fixes legacy CBI tables and overview details", st == 200
          and ".cbi-page-actions:not(:has(button" in extra_css and "cbi-button-up" in extra_css
          and "data:image/svg+xml" in extra_css
          and "#view table.cbi-section-table td input" in extra_css
          and ".ov-details" in extra_css
          and ".config-editor-title .config-file-name" in extra_css
          and '.ifacebox-head[style*="#90f090"]' in extra_css
          and ".nd-score-ring span" in extra_css
          and ".cb-cron-tip" in extra_css
          and "form:has(#cbi-system-led > em) > .cbi-page-actions" in extra_css
          and 'embed[src$=".svg"]' in extra_css, st)
    st, hs, luci_js, raw = get("/luci-static/carbon/carbon-luci.js?v=20261229e")
    check("carbon-luci.js marks active URL tabs", st == 200 and "markActiveUrlTabs" in luci_js
          and "ul.tabs > li" in luci_js, st)
    st, hs, fw_css, raw = get("/luci-static/carbon/firewall.css")
    check("firewall CSS labels readable", st == 200 and "font-size: 10.5px" in fw_css, st)
    st, hs, pm_html, raw = get("/cgi-bin/luci/admin/status/procmgr", cookie=ck)
    check("procmgr uses paged and searchable layout", st == 200 and 'id="pmPager"' in pm_html
          and 'id="pmPlugPager"' in pm_html and 'id="pmPlugSearch"' in pm_html
          and "procmgr.css?v=20261231a" in pm_html and 'id="pmHist" hidden' in pm_html
          and "stack traceback" not in pm_html.lower(), (st, pm_html[:160]))
    st, hs, pm_css, raw = get("/luci-static/carbon/procmgr.css?v=20261231a")
    check("procmgr CSS secondary text meets contrast", st == 200 and ".pm-pgbtn" in pm_css
          and ".pm-plugsearch" in pm_css and "--cb-text-3" not in pm_css, st)

    # ---- 10c. inner pages: unified logs, routes, crontab, LEDs, realtime embeds ----
    st, hs, logs_raw, raw = get("/cgi-bin/luci/carbon-api/logs?src=messages&lines=120", cookie=ck)
    try:
        logs_json = json.loads(logs_raw)
    except Exception:
        logs_json = {}
    check("logs API returns system log tail", st == 200 and logs_json.get("ok") is True
          and logs_json.get("source") == "messages" and logs_json.get("kind") == "syslog"
          and isinstance(logs_json.get("lines"), list) and len(logs_json["lines"]) >= 1
          and logs_json.get("returned") == len(logs_json["lines"])
          and logs_json.get("total", 0) >= logs_json.get("returned", 0), (st, logs_raw[:160]))
    for lsrc, lkind in [("secure", "syslog"), ("cron", "syslog"), ("kernel", "dmesg")]:
        st, hs, lj_raw, raw = get("/cgi-bin/luci/carbon-api/logs?src=" + lsrc + "&lines=60", cookie=ck)
        try:
            lj = json.loads(lj_raw)
        except Exception:
            lj = {}
        check("logs API " + lsrc, st == 200 and lj.get("ok") is True and lj.get("source") == lsrc
              and lj.get("kind") == lkind and isinstance(lj.get("lines"), list) and len(lj["lines"]) >= 1,
              (st, lj_raw[:140]))
    st, hs, lj_raw, raw = get("/cgi-bin/luci/carbon-api/logs?src=bogus&lines=5", cookie=ck)
    try:
        lj = json.loads(lj_raw)
    except Exception:
        lj = {}
    check("logs API falls back to system log", st == 200 and lj.get("source") == "messages"
          and lj.get("limit") == 100, (st, lj_raw[:120]))
    st, hs, sl_page, raw = get("/cgi-bin/luci/admin/status/syslog", cookie=ck)
    check("system log page uses Carbon log viewer", st == 200 and 'id="cb-logview"' in sl_page
          and 'data-default="messages"' in sl_page and 'id="cblv-list"' in sl_page
          and "logview.css?v=20261231a" in sl_page and "logview.js?v=20261230a" in sl_page
          and "stack traceback" not in sl_page.lower(), (st, sl_page[:160]))
    st, hs, dm_page, raw = get("/cgi-bin/luci/admin/status/dmesg", cookie=ck)
    check("kernel log page uses Carbon log viewer", st == 200 and 'id="cb-logview"' in dm_page
          and 'data-default="kernel"' in dm_page and 'id="cblv-list"' in dm_page
          and "stack traceback" not in dm_page.lower(), (st, dm_page[:160]))
    st, hs, lvjs, raw = get("/luci-static/carbon/logview.js?v=20261230a")
    check("log viewer JS fetches logs API and escapes text", st == 200
          and "/cgi-bin/luci/carbon-api/logs" in lvjs and "textContent" in lvjs
          and "createTextNode" in lvjs, st)
    st, hs, rt_page, raw = get("/cgi-bin/luci/admin/status/routes", cookie=ck)
    check("routes page uses searchable Carbon cards", st == 200 and 'id="carbon-routes"' in rt_page
          and 'id="cbrt-q"' in rt_page and "cbrt-summary" in rt_page and "cbrt-copy" in rt_page
          and "cbrt-table" in rt_page and "192.168." in rt_page
          and "stack traceback" not in rt_page.lower(), (st, rt_page[:160]))
    st, hs, cr_page, raw = get("/cgi-bin/luci/admin/system/crontab", cookie=ck)
    check("crontab page shows localized format hint", st == 200 and "cb-cron-tip" in cr_page
          and "min hour day month weekday command" in cr_page
          and "Note: you need to manually restart" not in cr_page
          and 'id="cbi-crontab"' in cr_page and "stack traceback" not in cr_page.lower(),
          (st, cr_page[:160]))
    st, hs, led_page, raw = get("/cgi-bin/luci/admin/system/leds", cookie=ck)
    check("LEDs page still renders stock editor", st == 200 and "cbi-system-led" in led_page
          and "stack traceback" not in led_page.lower(), (st, led_page[:160]))
    st, hs, rtload, raw = get("/cgi-bin/luci/admin/status/realtime/load", cookie=ck)
    check("realtime load page uses Carbon live load dashboard", st == 200
          and 'id="cb-load"' in rtload and 'id="cbl-canvas"' in rtload
          and "load_status" in rtload and "/cgi-bin/luci/carbon-api/cpu-stat" in rtload
          and 'id="bwsvg"' not in rtload and "realtime-embed.js?v=20261230c" in rtload
          and "stack traceback" not in rtload.lower(), (st, rtload[:160]))
    st, hs, rtbw, raw = get("/cgi-bin/luci/admin/status/realtime/bandwidth", cookie=ck)
    check("realtime traffic page uses embedded chart surface", st == 200 and "bandwidth.svg" in rtbw
          and "realtime-embed.js?v=20261230c" in rtbw, st)
    st, hs, rtjs, raw = get("/luci-static/carbon/realtime-embed.js?v=20261230c")
    check("realtime embed adapter themes embedded SVG charts", st == 200 and "getSVGDocument" in rtjs
          and "MutationObserver" in rtjs and "data-darkmode" in rtjs and "polyline" in rtjs
          and "renderLoad" in rtjs and "cbLoadLayer" in rtjs, st)
    st, hs, ov_html, raw = get("/cgi-bin/luci/admin/status/overview", cookie=ck)
    check("overview details use Carbon cards", st == 200 and 'class="ov-details"' in ov_html
          and "cb-card ov-card" in ov_html and 'id="memtotal"' in ov_html
          and 'id="lease_status_table"' in ov_html and 'id="wifi_assoc_table"' in ov_html
          and 'class="ov-wifi-networks"' in ov_html and 'id="wifi_status_table"' in ov_html
          and "background-color:#CCCCCC" not in ov_html and "stack traceback" not in ov_html.lower(),
          (st, ov_html[:140]))
    check("overview CSS adapts details tables and meters", ".ov-details" in extra_css
          and ".ov-meter" in extra_css and ".ov-wifi-net" in extra_css
          and "@media (max-width: 900px)" in extra_css and "#wifi_assoc_table { min-width: 0; }" in extra_css)
    st, hs, ov_json, raw = get("/cgi-bin/luci/admin/status/overview?status=1", cookie=ck)
    try:
        ovj = json.loads(ov_json)
    except Exception:
        ovj = {}
    check("overview status JSON keeps live data", st == 200 and isinstance(ovj, dict)
          and "localtime" in ovj and "memory" in ovj and "leases" in ovj and "wifinets" in ovj,
          (st, ov_json[:120]))
    st, hs, spage, raw = get("/cgi-bin/luci/admin/system/carbon-update", cookie=ck)
    check("theme settings has customize/manage actions", st == 200 and 'id="cs-dash-open"' in spage and 'id="cs-menu-open"' in spage
          and 'id="cs-names-manage"' in spage and "carbon10086-zh-cn.js" not in spage)

    # ---- 10d. OpenClash Earth node picker ----
    st, hs, ocpage, raw = get("/cgi-bin/luci/admin/services/openclash", cookie=ck)
    check("OpenClash page embeds Earth picker script + skin", st == 200 and 'class="oc"' in ocpage
          and "main-cards-container" in ocpage and "openclash-earth.js?v=20270101t" in ocpage
          and "openclash-carbon.css?v=20270101f" in ocpage
          and "stack traceback" not in ocpage.lower(), (st, ocpage[:160]))
    st, ocj = api_get("openclash", tok)
    ocg = ocj.get("groups") if isinstance(ocj, dict) else None
    ocadv = ocj.get("adv") if isinstance(ocj, dict) else None
    check("openclash API summary", st == 200 and isinstance(ocj, dict) and ocj.get("ok") is True
          and ocj.get("running") is True and isinstance(ocg, list) and len(ocg) >= 2
          and isinstance(ocj.get("nodes"), dict) and len(ocj["nodes"]) >= 1
          and any(g.get("selectable") is True for g in ocg)
          and all(g.get("selectable") is True for g in ocg if g.get("type") in ("Selector", "URLTest", "Fallback"))
          and isinstance(ocadv, dict) and ocadv.get("proxy_mode") in ("rule", "global", "direct")
          and isinstance(ocadv.get("tun"), bool) and ocadv.get("china_ip_route") in ("0", "1", "2")
          and isinstance(ocadv.get("enable_udp_proxy"), bool), (st, str(ocj)[:160]))
    ocraw = json.dumps(ocj, ensure_ascii=False) if isinstance(ocj, dict) else ""
    check("openclash API never leaks secret or config path", isinstance(ocj, dict) and ocj.get("ok") is True
          and not any(x in ocraw.lower() for x in ("secret", "dashboard_password", "bby.yaml", "/etc/openclash")),
          ocraw[:120])
    st, hs, odeny, raw = get("/cgi-bin/luci/carbon-api/openclash")
    check("openclash API requires login", st == 403 and "denied" in odeny, st)
    st, hs, ocsrf, raw = req("POST", "/cgi-bin/luci/carbon-api/openclash-select",
                             body=json.dumps({"group": "x", "name": "y"}),
                             headers={"Content-Type": "application/json"}, cookie=ck)
    check("openclash POST requires CSRF header", st == 403 and "denied" in ocsrf, st)
    st, r = api_post("openclash-select", {"group": "__no_such_group__", "name": "x"}, tok)
    check("openclash select validates group", st == 200 and r.get("ok") is False
          and r.get("error") == "bad_group", r)
    st, r = api_post("openclash-delay", {"group": "__no_such_group__"}, tok)
    check("openclash delay validates target", st == 200 and r.get("ok") is False
          and r.get("error") in ("bad_group", "bad_node"), r)
    oc_blocked = ((ocj.get("marks") or {}).get("block") or []) if isinstance(ocj, dict) else []
    st, r = api_post("openclash-select", {"group": "__no_such_group__", "name": oc_blocked[0] if oc_blocked else "x"}, tok)
    check("auto groups selectable; blocked marks not refused early", st == 200 and isinstance(r, dict)
          and r.get("ok") is False and r.get("error") == "bad_group"
          and all(g.get("selectable") is True for g in (ocg or [])
                  if g.get("type") in ("Selector", "URLTest", "Fallback")), r)
    st, advbad = api_post("openclash-advanced", {"proxy_mode": "bogus"}, tok)
    check("openclash advanced rejects invalid values", st == 200 and isinstance(advbad, dict)
          and advbad.get("ok") is False and advbad.get("error") == "bad_request", advbad)
    adv0 = ocadv if isinstance(ocadv, dict) else {}
    st, advnoop = api_post("openclash-advanced", {
        "proxy_mode": adv0.get("proxy_mode"), "tun": adv0.get("tun"),
        "china_ip_route": adv0.get("china_ip_route"),
        "router_self_proxy": adv0.get("router_self_proxy"),
        "enable_udp_proxy": adv0.get("enable_udp_proxy"),
        "disable_udp_quic": adv0.get("disable_udp_quic"),
        "ipv6_enable": adv0.get("ipv6_enable"),
    }, tok)
    check("openclash advanced no-op round-trip", st == 200 and isinstance(advnoop, dict)
          and advnoop.get("ok") is True and advnoop.get("changed") == 0
          and advnoop.get("restarting") is False, advnoop)

    # ---- 10e. OCSpeed bridge used by the Earth workbench (same entry points as the ocspeed page) ----
    st, osj = api_get("ocspeed", tok)
    check("ocspeed API exposes status + scheduled auto settings", st == 200 and isinstance(osj, dict)
          and osj.get("ok") is True and "busy" in osj and isinstance(osj.get("enabled"), bool)
          and isinstance(osj.get("interval"), int) and isinstance(osj.get("group"), str)
          and "last_run" in osj and "duration" in osj, (st, str(osj)[:140]))
    st, ogj = api_get("ocspeed-origin", tok)
    check("ocspeed-origin returns real public IP geo coordinates", st == 200 and isinstance(ogj, dict)
          and ogj.get("ok") is True and isinstance(ogj.get("ip"), str)
          and isinstance(ogj.get("lat"), (int, float)) and -90 <= ogj.get("lat") <= 90
          and isinstance(ogj.get("lon"), (int, float)) and -180 <= ogj.get("lon") <= 180
          and ogj.get("ip") != ogj.get("proxy_ip", None), (st, str(ogj)[:160]))
    os_enabled = bool(osj.get("enabled")) if isinstance(osj, dict) else False
    # No-op round-trip with the current value: exercises speedswitch.sh enable/disable
    # without changing the router's cron/scheduled auto-test state.
    st, oaj = api_post("ocspeed-auto", {"enabled": os_enabled}, tok)
    check("ocspeed-auto round-trips scheduled auto test", st == 200 and isinstance(oaj, dict)
          and oaj.get("ok") is True and oaj.get("enabled") is os_enabled
          and isinstance(oaj.get("interval"), int), (st, str(oaj)[:140]))
    st, _ohs, _otxt, raw = get("/luci-static/carbon/openclash-earth.js?v=20270101f")
    check("Earth script wires ocspeed page auto-test bridge", st == 200 and b"ocspeed-auto" in raw
          and b"schedAuto" in raw and b"ocspeed-run" in raw and b"openclash-advanced" in raw
          and b"MONO_ALIAS" in raw)

    # ---- 11. static assets / symlinks ----
    for name, path in [
        ("carbon-luci.js", "/luci-static/carbon/carbon-luci.js"),
        ("carbon.css", "/luci-static/carbon/carbon.css?v=1.2.6-r2"),
        ("carbon-10086.css", "/luci-static/carbon/carbon-10086.css?v=20261231c"),
        ("wireless.css", "/luci-static/carbon/wireless.css?v=20261231d"),
        ("wireless.js", "/luci-static/carbon/wireless.js?v=20261231f"),
        ("hosts.css", "/luci-static/carbon/hosts.css?v=20261231b"),
        ("hosts.js", "/luci-static/carbon/hosts.js?v=20261231b"),
        ("carbon.js", "/luci-static/carbon/carbon.js?v=1.2.6-r2"),
        ("topology.js", "/luci-static/carbon/topology.js?v=1.2.6-r2"),
        ("i18n zh-cn", "/luci-static/carbon/i18n/zh-cn.js?v=1.2.6-r2"),
        ("logview.css", "/luci-static/carbon/logview.css?v=20261231a"),
        ("logview.js", "/luci-static/carbon/logview.js?v=20261230a"),
        ("realtime-embed.js", "/luci-static/carbon/realtime-embed.js?v=20261230c"),
        ("shared resources/cbi.js", "/luci-static/resources/cbi.js"),
        ("shared nradio jquery", "/luci-static/nradio/js/jquery.min.js"),
        ("openclash-earth.css", "/luci-static/carbon/openclash-earth.css?v=20270101f"),
        ("openclash-earth.js", "/luci-static/carbon/openclash-earth.js?v=20270101f"),
        ("openclash-carbon.css", "/luci-static/carbon/openclash-carbon.css?v=20270101f"),
        ("openclash-earth globe", "/luci-static/carbon/openclash-earth/openclash-earth-globe.js?v=20270101f"),
        ("openclash-earth regions", "/luci-static/carbon/openclash-earth/regions.js?v=20270101f"),
        ("openclash-earth d3-array", "/luci-static/carbon/openclash-earth/vendor/d3-array.min.js?v=20270101f"),
        ("openclash-earth d3-geo", "/luci-static/carbon/openclash-earth/vendor/d3-geo.min.js?v=20270101f"),
        ("openclash-earth topojson", "/luci-static/carbon/openclash-earth/vendor/topojson-client.min.js?v=20270101f"),
        ("openclash-earth world-110m", "/luci-static/carbon/openclash-earth/world-110m.json?v=20270101f"),
        ("istore-carbon.css", "/luci-static/carbon/istore-carbon.css?v=20261231a"),
    ]:
        st, hs, txt, raw = get(path)
        check("static " + name, st == 200 and len(raw) > 100, (st, len(raw)))

    # ---- 11b. iStore page inside the Carbon instance (when iStore is installed) ----
    st, hs, ist_html, raw = get("/cgi-bin/luci/admin/store/pages", cookie=ck)
    if st == 200 and 'id="app"' in ist_html:
        check("iStore page loads Carbon iStore layer", "istore-carbon.css" in ist_html
              and "iStore" in ist_html, (st, ist_html[:160]))
        st2, hs2, ist_js, raw2 = get("/luci-static/istore/index.js", cookie=ck)
        check("iStore SPA asset shared into instance", st2 == 200 and len(raw2) > 1000, (st2, len(raw2)))
    else:
        print("SKIP iStore page (iStore not installed on this router) ::", st)

    # ---- 12. language switch (restores auto) ----
    st, r = api_post("language-set", {"lang": "zh_cn"}, tok)
    check("language-set zh_cn", r.get("ok") is True and r.get("lang") == "zh_cn", r)
    st, hs, html_zh, raw = get("/cgi-bin/luci/admin/status/overview", cookie=ck, headers={"Accept-Language": "en-US,en;q=0.9"})
    check("zh_cn page lang + i18n bundle", '<html lang="zh-cn"' in html_zh and "carbon.css" in html_zh
          and ('i18n/zh-cn.js' in html_zh) and 'data-page="admin-status-overview"' in html_zh, html_zh[:220])
    st, hs, cr_zh, raw = get("/cgi-bin/luci/admin/system/crontab", cookie=ck)
    check("crontab Chinese format hint under zh_cn", st == 200 and "时间格式" in cr_zh
          and "分 时 日 月 周 命令" in cr_zh and "cb-cron-tip" in cr_zh, st)
    st, hs, sl_zh, raw = get("/cgi-bin/luci/admin/status/syslog", cookie=ck)
    check("system log page Chinese title under zh_cn", st == 200 and "系统日志" in sl_zh
          and "认证日志" in sl_zh and 'id="cb-logview"' in sl_zh, st)
    st, r = api_post("language-set", {"lang": "xx_nope"}, tok)
    check("language-set rejects unknown", r.get("ok") is False and r.get("error") == "invalid_lang", r)
    st, r = api_post("language-set", {"lang": "auto"}, tok)
    check("language-set restored auto", r.get("ok") is True and r.get("lang") == "auto", r)
    st, hs, html_en, raw = get("/cgi-bin/luci/admin/status/overview", cookie=ck, headers={"Accept-Language": "en-US,en;q=0.9"})
    check("auto language back to en", '<html lang="en"' in html_en and "i18n/zh-cn.js" not in html_en, html_en[:220])

    # ---- 12b. Carbon <-> NRadio theme switch ----
    st, hs, tpage, raw = get("/cgi-bin/luci/admin/system/carbon-theme", cookie=ck)
    mt = re.search(r'name="token" value="([^"]+)"', tpage)
    ttoken = mt.group(1) if mt else ""
    check("theme switch page renders in Carbon mode", st == 200 and "carbon-theme-switch" in tpage and "cb-app" in tpage
          and 'value="carbon"' in tpage and 'value="nradio"' in tpage and 'value="carbon" checked' in tpage, st)
    form = urllib.parse.urlencode({"token": ttoken, "theme": "nradio"})
    st, hs, ttxt, raw = req("POST", "/cgi-bin/luci/admin/system/carbon-theme", body=form,
                            headers={"Content-Type": "application/x-www-form-urlencoded"}, cookie=ck)
    loc = dict((k.lower(), v) for k, v in hs).get("location", "")
    check("theme switch to NRadio redirects", st == 302 and "/cgi-bin/luci/admin/system/carbon-theme" in loc, (st, loc, ttxt[:120]))
    st, hs, nhtml, raw = get("/cgi-bin/luci/admin/status/overview", cookie=ck)
    check("NRadio theme active on 10086", st == 200 and 'class="cb-app"' not in nhtml and "CARBON_BOOT" not in nhtml
          and "/luci-static/nradio/" in nhtml and "stack traceback" not in nhtml.lower(), (st, nhtml[:200]))
    st, hs, nlogin, raw = get("/cgi-bin/luci/admin/status/overview", headers={"Accept-Language": "en-US,en;q=0.9"})
    check("NRadio login page uses private theme assets", st == 403 and "/luci-static/nradio/" in nlogin
          and "/luci-static/carbon/" not in nlogin and "carbon-luci.js" not in nlogin
          and "login-page" in nlogin and "stack traceback" not in nlogin.lower(), (st, nlogin[:160]))
    st, hs, ntpage, raw = get("/cgi-bin/luci/admin/system/carbon-theme", cookie=ck)
    check("theme switch page renders in NRadio mode", st == 200 and "carbon-theme-switch" in ntpage
          and "/luci-static/nradio/" in ntpage and 'value="nradio" checked' in ntpage, st)
    mt = re.search(r'name="token" value="([^"]+)"', ntpage)
    ttoken2 = mt.group(1) if mt else ""
    form = urllib.parse.urlencode({"token": ttoken2, "theme": "carbon"})
    st, hs, ttxt, raw = req("POST", "/cgi-bin/luci/admin/system/carbon-theme", body=form,
                            headers={"Content-Type": "application/x-www-form-urlencoded"}, cookie=ck)
    loc = dict((k.lower(), v) for k, v in hs).get("location", "")
    check("theme switch back to Carbon redirects", st == 302 and "/cgi-bin/luci/admin/system/carbon-theme" in loc, (st, loc))
    st, hs, chtml, raw = get("/cgi-bin/luci/admin/status/overview", cookie=ck)
    check("Carbon theme restored on 10086", st == 200 and 'class="cb-app"' in chtml and "CARBON_BOOT" in chtml
          and "/luci-static/carbon/carbon.css" in chtml, st)
    form = urllib.parse.urlencode({"token": ttoken, "theme": "bogus"})
    st, hs, ttxt, raw = req("POST", "/cgi-bin/luci/admin/system/carbon-theme", body=form,
                            headers={"Content-Type": "application/x-www-form-urlencoded"}, cookie=ck)
    check("theme switch rejects invalid theme", st == 200 and "alert-message error" in ttxt, st)

    # cleanup before logout
    cleanup(tok)
    st, settings2 = api_get("settings", tok)
    check("cleanup leaves defaults", settings2.get("default_home") is False and settings2.get("content_width") == "standard"
          and settings2.get("dashboard_custom") is False and settings2.get("simple_menu_custom") is False and settings2.get("logo") == "", settings2)

    # ---- 13. logout ----
    st, hs, txt, raw = get("/cgi-bin/luci/admin/logout", cookie=ck)
    sc = [v for k, v in hs if k.lower() == "set-cookie"]
    loc = dict((k.lower(), v) for k, v in hs).get("location", "")
    check("logout redirects to entry with expired renamed cookie",
          st == 302 and loc == "/cgi-bin/luci/" and any(c.startswith("carbon10086_sysauth=") and "expires=Thu, 01 Jan 1970" in c for c in sc)
          and not any(c.startswith("sysauth=") for c in sc), (st, loc, sc))
    st, hs, txt, raw = get("/cgi-bin/luci/admin/status/overview", cookie=ck)
    check("session gone after logout -> login page", st == 403 and "cb-login-card" in txt, st)

    failed = [r for r in RESULTS if not r[1]]
    print("\nSUMMARY total=%d passed=%d failed=%d" % (len(RESULTS), len(RESULTS) - len(failed), len(failed)))
    for name, _, detail in failed:
        print("  FAILED:", name, "::", str(detail)[:300])
    return 0 if not failed else 1


if __name__ == "__main__":
    try:
        rc = main()
    except Exception as e:
        import traceback
        traceback.print_exc()
        rc = 2
    sys.exit(rc)
