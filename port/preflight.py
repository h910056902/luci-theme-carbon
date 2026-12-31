# -*- coding: utf-8 -*-
"""Upload the assembled instance tree to /tmp only and validate Lua syntax / templates."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import instance_tree
import rsh

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
REMOTE = "/tmp/c10086pf"


def main():
    try:
        data = instance_tree.build_tar()
    except RuntimeError as e:
        print("FAIL", e)
        return 1
    print("assembled instance tar: %d bytes" % len(data))
    c = rsh.connect()
    try:
        rsh.upload(c, data, "/tmp/c10086pf.tar")
        rc, out, err = rsh.run(
            c,
            "rm -rf " + REMOTE + " /tmp/c10086pf.tar.used && mkdir -p " + REMOTE
            + " && tar -xf /tmp/c10086pf.tar -C " + REMOTE + " && echo EXTRACT_OK && find "
            + REMOTE + " -type f | wc -l",
            60,
        )
        print(out.strip(), err.strip())

        lua = r'''
local base = "/tmp/c10086pf"
package.path = base .. "/usr/lib/lua/?.lua;" .. base .. "/usr/lib/lua/?/init.lua;" .. package.path
local function check_load(path)
  local f, err = loadfile(path)
  if not f then print("LUA_FAIL " .. path .. " :: " .. tostring(err)) else print("LUA_OK " .. path) end
end
check_load(base .. "/www/cgi-bin/luci")
local p = io.popen("find " .. base .. "/usr/lib/lua -name '*.lua' | sort")
for line in p:lines() do check_load(line) end
p:close()

local okm = {}
for _, name in ipairs({ "carbon10086.json", "carbon10086.util", "carbon10086.data", "carbon10086.wireless", "carbon10086.topology", "carbon10086.names", "carbon10086.settings", "carbon10086.logs", "carbon10086.openclash", "carbon10086.ocspeed", "carbon10086.api" }) do
  local ok, mod = pcall(require, name)
  print("REQUIRE " .. name .. " " .. tostring(ok) .. " " .. type(mod))
  if not ok then print("  ERR " .. tostring(mod)) end
end

local okj, J = pcall(require, "carbon10086.json")
if okj then
  print("JSON1 " .. J.encode({ a = 1, b = "x\"y\n", c = J.arr({}), d = {}, e = J.null, f = J.arr({1, 2, "z"}) }))
  local d = J.decode('{"a":1,"b":[true,false,null],"c":{"d":"e"}}')
  print("JSON2 " .. tostring(type(d)) .. " " .. tostring(d and d.a) .. " " .. tostring(d and type(d.b)) .. " " .. tostring(d and d.c and d.c.d))
  print("JSON3 " .. J.encode(J.decode('{"x":[]}')))
end

local okn, N = pcall(require, "carbon10086.names")
if okn then
  local tests = {
    { "C2:97:80:AD:4A:E2", true },
    { "c2-97-80-ad-4a-e2", true },
    { "c297.80ad.4ae2", true },
    { "c29780ad4ae2", true },
    { "01:00:5e:00:00:01", false },
    { "ff:ff:ff:ff:ff:ff", false },
    { "zz:00:00:00:00:00", false },
  }
  for _, t in ipairs(tests) do
    local r = N.validate_name(nil)
    print("VNAME0 " .. tostring(r.ok) .. " [" .. tostring(r.value) .. "]")
    break
  end
  local function vr(name)
    local r = N.validate_name(name)
    print("VNAME " .. string.format("%q", tostring(name)) .. " ok=" .. tostring(r.ok) .. " val=" .. string.format("%q", tostring(r.value or r.error)))
  end
  vr("  Living   Room   TV  ")
  vr("\227\128\128Kitchen\194\160Hub\227\128\128")
  vr("a\1b")
  vr(string.rep("a", 49))
  vr(string.rep("a", 48))
  vr("\237\160\128")
  vr("\244\144\128\128")
  local rt = N.validate_type(nil)
  print("VTYPE0 " .. tostring(rt.ok) .. " [" .. tostring(rt.value) .. "]")
  for _, tv in ipairs({ "", "auto", "tv", "phone", "bogus" }) do
    local r = N.validate_type(tv)
    print("VTYPE " .. tostring(tv) .. " ok=" .. tostring(r.ok) .. " val=" .. tostring(r.value or r.error))
  end
end

local oks, S = pcall(require, "carbon10086.settings")
if oks then
  local lang = S.languages()
  local parts = {}
  for _, o in ipairs(lang.options or {}) do parts[#parts+1] = o.code .. ":" .. o.short .. ":" .. o.label end
  print("LANGS selected=" .. tostring(lang.selected) .. " " .. table.concat(parts, " | "))
end

local okt, parser = pcall(require, "luci.template.parser")
if okt then
  local p2 = io.popen("find " .. base .. "/usr/lib/lua/luci/view -name '*.htm' | sort")
  for line in p2:lines() do
    local fn, _, perr = parser.parse(line)
    print("TPL " .. (fn and "OK " or "FAIL ") .. line .. (fn and "" or (" :: " .. tostring(perr))))
  end
  p2:close()
else
  print("TPL parser missing " .. tostring(parser))
end
'''
        rsh.upload(c, lua.encode("utf-8"), "/tmp/c10086pf_check.lua")
        rc, out, err = rsh.run(c, "lua /tmp/c10086pf_check.lua 2>&1", 60)
        print(out)
        if err.strip():
            print("STDERR:", err)
        rsh.run(c, "rm -rf " + REMOTE + " /tmp/c10086pf.tar /tmp/c10086pf_check.lua", 30)
    finally:
        c.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
