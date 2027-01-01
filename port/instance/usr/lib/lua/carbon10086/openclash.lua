-- Read-only summary and guarded controls for the local OpenClash (mihomo) API.
-- The API secret stays on the router: browsers only talk to this module through
-- /cgi-bin/luci/carbon-api/openclash* (session + CSRF checks live in api.lua).
local M = {}

local J = require "carbon10086.json"
local U = require "carbon10086.util"

local CACHE_FILE = "/tmp/carbon10086-oc-cache"
local STAMP_GROUP = "/tmp/carbon10086-oc-delay-group.stamp"
local STAMP_NODE = "/tmp/carbon10086-oc-delay-node.stamp"
local DELAY_URL = "http://www.gstatic.com/generate_204"
local DELAY_TIMEOUT_MS = 5000
-- Read-only marks and last ocspeed node latencies (written by the ocspeed app).
-- They are merged into each summary, never cached here, so edits show up on
-- the next poll; the files are tiny.
local MARKS_FILE = "/etc/openclash-helper/node_marks.json"
local NODES_FILE = "/etc/openclash-helper/nodes.json"

local GROUP_TYPES = {
	Selector = true, URLTest = true, Fallback = true,
	LoadBalance = true, Relay = true, Smart = true,
}
-- mihomo accepts PUT /proxies/<group> for these types (URLTest/Fallback get a
-- manual "fixed" pick); other group types stay read-only.
local MANUAL_GROUP_TYPES = {
	Selector = true, URLTest = true, Fallback = true,
}
local SKIP_LEAF_TYPES = {
	Direct = true, Reject = true, RejectDrop = true, Compatible = true,
	Pass = true, Dns = true, PassRule = true,
}

local function trim(s)
	return (tostring(s or ""):gsub("^%s+", ""):gsub("%s+$", ""))
end

local function urlenc(s)
	return (tostring(s or ""):gsub("([^A-Za-z0-9%-_%.~])", function(c)
		return string.format("%%%02X", string.byte(c))
	end))
end

local function strip_yaml(v)
	v = trim(v)
	if #v >= 2 then
		local a, b = v:sub(1, 1), v:sub(-1)
		if (a == '"' and b == '"') or (a == "'" and b == "'") then
			v = v:sub(2, -2)
		end
	end
	return v
end

-- UCI lookup with a tiny /etc/config/openclash fallback for contexts where
-- luci.model.uci is unavailable (e.g. standalone CLI tests).
local function uci_get(option)
	local ok, uci = pcall(require, "luci.model.uci")
	if ok and type(uci) == "table" and type(uci.cursor) == "function" then
		local okc, cur = pcall(uci.cursor)
		if okc and cur then
			local okg, v = pcall(cur.get, cur, "openclash", "config", option)
			if okg and type(v) == "string" and v ~= "" then return v end
		end
	end
	local text = U.readfile("/etc/config/openclash")
	if not text then return nil end
	local in_cfg = false
	for line in text:gmatch("[^\r\n]+") do
		if line:match("^%s*config%s+openclash%s+['\"]?config['\"]?") then
			in_cfg = true
		elseif line:match("^%s*config%s") then
			in_cfg = false
		elseif in_cfg then
			local k, v = line:match("^%s*option%s+([%w_]+)%s+(.*)$")
			if k == option and v then
				v = strip_yaml(v)
				if v ~= "" then return v end
			end
		end
	end
	return nil
end

-- Resolve the running config and the local controller port / bearer secret.
local function api_config()
	local cfg_path = uci_get("config_path") or ""
	local base = cfg_path:match("([^/]+)$")
	local runtime = base and ("/etc/openclash/" .. base) or nil
	local yaml = runtime and U.readfile(runtime) or nil
	if not yaml and cfg_path ~= "" then yaml = U.readfile(cfg_path) end
	if not yaml then return nil, "no_config" end

	local secret, ctrl = "", nil
	for line in yaml:gmatch("[^\r\n]+") do
		if not ctrl then
			local cv = line:match("^external%-controller:%s*(.-)%s*$")
			if cv then ctrl = trim(cv) end
		end
		if secret == "" then
			local sv = line:match("^secret:%s*(.-)%s*$")
			if sv then
				sv = strip_yaml(sv:gsub("%s+#.*$", ""))
				if sv ~= "" then secret = sv end
			end
		end
	end
	if secret == "" then secret = uci_get("dashboard_password") or "" end

	local port = 9090
	if ctrl then
		local p = ctrl:match(":(%d+)%s*$")
		if p then port = tonumber(p) end
	end
	return { port = port, secret = secret, config = runtime or cfg_path }
end

local function send_all(sock, data)
	local pos, len = 1, #data
	while pos <= len do
		local n, err = sock:send(data:sub(pos))
		if not n then return nil, err or "send" end
		if n <= 0 then return nil, "send" end
		pos = pos + n
	end
	return true
end

local function dechunk(body)
	local out, pos = {}, 1
	while true do
		local nl = body:find("\r\n", pos, true)
		if not nl then break end
		local size = tonumber((body:sub(pos, nl - 1):gsub(";.*$", "")), 16)
		if not size or size <= 0 then break end
		local start = nl + 2
		out[#out + 1] = body:sub(start, start + size - 1)
		pos = start + size + 2
	end
	return table.concat(out)
end

-- Minimal HTTP/1.0 client over nixio sockets (localhost only).
-- This nixio build exposes recv()/setblocking()/gettimeofday()/nanosleep()
-- instead of receive()/settimeout(), so reads use non-blocking polling with
-- an explicit deadline.
local function raw_http(port, secret, method, path, body, timeout)
	local nixio = require "nixio"
	local sock = nixio.socket("inet", "stream")
	if not sock then return nil, "clash_down" end
	local okc, cok = pcall(sock.connect, sock, "127.0.0.1", port)
	if not okc or not cok then
		pcall(sock.close, sock)
		return nil, "clash_down"
	end

	local req = {
		method .. " " .. path .. " HTTP/1.0",
		"Host: 127.0.0.1:" .. tostring(port),
		"Accept: application/json",
		"Connection: close",
	}
	if secret ~= "" then req[#req + 1] = "Authorization: Bearer " .. secret end
	if body then
		req[#req + 1] = "Content-Type: application/json"
		req[#req + 1] = "Content-Length: " .. tostring(#body)
	end
	local payload = table.concat(req, "\r\n") .. "\r\n\r\n" .. (body or "")

	local sent = send_all(sock, payload)
	if not sent then
		pcall(sock.close, sock)
		return nil, "clash_down"
	end

	local okb = pcall(sock.setblocking, sock, false)
	if not okb then
		pcall(sock.close, sock)
		return nil, "clash_down"
	end

	local now_fn = nixio.gettimeofday or os.time
	local deadline = now_fn() + (timeout or 4)
	local chunks, total = {}, 0
	local max = 8 * 1024 * 1024
	local timed_out = false
	while total < max do
		local d, e = sock:recv(16384)
		if d and #d > 0 then
			chunks[#chunks + 1] = d
			total = total + #d
		elseif e then
			local retry = (e == 11 or e == 4 or e == "EAGAIN" or e == "EWOULDBLOCK" or e == "EINTR")
			if not retry then break end
			if now_fn() >= deadline then
				timed_out = true
				break
			end
			if type(nixio.nanosleep) == "function" then
				nixio.nanosleep(0, 5000000)
			else
				break
			end
		else
			break
		end
	end
	pcall(sock.close, sock)
	if timed_out and total == 0 then return nil, "timeout" end

	local raw = table.concat(chunks)
	local sep = raw:find("\r\n\r\n", 1, true)
	if not sep then return nil, "bad_response" end
	local head = raw:sub(1, sep - 1)
	local resp_body = raw:sub(sep + 4)
	local status = tonumber(head:match("^HTTP/%d%.%d%s+(%d%d%d)"))
	if not status then return nil, "bad_response" end
	if head:lower():find("transfer%-encoding:%s*chunked") then
		resp_body = dechunk(resp_body)
	end
	return { status = status, body = resp_body }
end

local function api_call(cfg, method, path, body_tbl, timeout)
	local body = body_tbl and J.encode(body_tbl) or nil
	local res, err = raw_http(cfg.port, cfg.secret, method, path, body, timeout)
	if not res then return nil, err or "clash_down" end
	if res.body and #res.body > 0 then
		local data = J.decode(res.body)
		if data ~= nil then res.data = data end
	end
	return res
end

local function valid_text(v, maxlen)
	if type(v) ~= "string" then return false end
	if #v < 1 or #v > maxlen then return false end
	if v:find("%c") then return false end
	return true
end

local function invalidate_cache()
	local fs = require "nixio.fs"
	if type(fs.unlink) == "function" then pcall(fs.unlink, CACHE_FILE) end
	if type(fs.remove) == "function" then pcall(fs.remove, CACHE_FILE) end
end

local function read_cache()
	local s = U.readfile(CACHE_FILE)
	if not s then return nil end
	local ts, body = s:match("^(%d+)\n(.*)$")
	if not ts or not body then return nil end
	if os.time() - tonumber(ts) > 5 then return nil end
	local data = J.decode(body)
	if type(data) == "table" and data.ok == true then return data end
	return nil
end

local function normalize(proxies, mode)
	local groups, nodes = {}, {}
	local names = {}
	for name, p in pairs(proxies) do
		if type(name) == "string" and type(p) == "table" then names[#names + 1] = name end
	end
	table.sort(names)

	for _, name in ipairs(names) do
		local p = proxies[name]
		local ptype = type(p.type) == "string" and p.type or ""
		if GROUP_TYPES[ptype] or type(p.all) == "table" then
			local all = J.arr({})
			if type(p.all) == "table" then
				for _, m in ipairs(p.all) do
					if type(m) == "string" then all[#all + 1] = m end
				end
			end
			groups[#groups + 1] = {
				name = name,
				type = ptype ~= "" and ptype or "Group",
				now = type(p.now) == "string" and p.now or J.null,
				selectable = MANUAL_GROUP_TYPES[ptype] == true,
				all = all,
			}
		elseif not SKIP_LEAF_TYPES[ptype] then
			local history = J.arr({})
			local delay = nil
			local last_ok = nil
			if type(p.history) == "table" then
				local start = #p.history - 9
				if start < 1 then start = 1 end
				for i = start, #p.history do
					local e = p.history[i]
					local d = type(e) == "table" and tonumber(e.delay) or nil
					if d then
						d = math.floor(d)
						history[#history + 1] = d > 0 and d or 0
						if i == #p.history then
							last_ok = d > 0 and d or nil
						end
					end
				end
			end
			delay = last_ok
			nodes[name] = {
				type = ptype,
				alive = p.alive == true,
				delay = delay or J.null,
				history = history,
			}
		end
	end
	return groups, nodes
end

local function read_marks()
	local fav, block = {}, {}
	local raw = U.readfile(MARKS_FILE)
	if raw and #raw > 0 then
		local d = J.decode(raw)
		if type(d) == "table" then
			if type(d.fav) == "table" then
				for _, n in ipairs(d.fav) do
					if type(n) == "string" and n ~= "" then fav[n] = true end
				end
			end
			if type(d.block) == "table" then
				for _, n in ipairs(d.block) do
					if type(n) == "string" and n ~= "" then block[n] = true end
				end
			end
		end
	end
	return fav, block
end

local function read_ods()
	local out = {}
	local raw = U.readfile(NODES_FILE)
	if raw and #raw > 0 then
		local d = J.decode(raw)
		if type(d) == "table" and type(d.nodes) == "table" then
			for _, x in ipairs(d.nodes) do
				if type(x) == "table" and type(x.n) == "string" and x.s == "ok" then
					local n = tonumber(x.d)
					if n and n > 0 then out[x.n] = math.floor(n) end
				end
			end
		end
	end
	return out
end

local function keys_array(set)
	local list = {}
	for k in pairs(set) do list[#list + 1] = k end
	table.sort(list)
	local arr = J.arr({})
	for _, k in ipairs(list) do arr[#arr + 1] = k end
	return arr
end

local function uci_cursor()
	local ok, uci = pcall(require, "luci.model.uci")
	if ok and type(uci) == "table" and type(uci.cursor) == "function" then
		local okc, cur = pcall(uci.cursor)
		if okc and cur then return cur end
	end
	return nil
end

local function oc_bool(option, default)
	local v = uci_get(option)
	if v == nil then return default end
	v = v:lower()
	return v == "1" or v == "true" or v == "yes" or v == "on"
end

-- Safe, non-secret OpenClash settings shown on the "Advanced" tab.
local function adv_status()
	local en = uci_get("en_mode") or "fake-ip"
	if not en:match("^fake%-ip") and not en:match("^redir%-host") then en = "fake-ip" end
	local pm = uci_get("proxy_mode") or "rule"
	if pm ~= "rule" and pm ~= "global" and pm ~= "direct" then pm = "rule" end
	local china = uci_get("china_ip_route") or "0"
	if china ~= "0" and china ~= "1" and china ~= "2" then china = "0" end
	local is_tun = en:match("%-tun$") ~= nil or en:match("%-mix$") ~= nil
	local is_mix = en:match("%-mix$") ~= nil
	return {
		proxy_mode = pm,
		en_mode = en,
		base_mode = en:match("^redir%-host") and "redir-host" or "fake-ip",
		tun = is_tun,
		tun_mix = is_mix,
		stack_type = uci_get("stack_type") or "",
		china_ip_route = china,
		router_self_proxy = oc_bool("router_self_proxy", true),
		enable_udp_proxy = oc_bool("enable_udp_proxy", true),
		disable_udp_quic = oc_bool("disable_udp_quic", true),
		ipv6_enable = oc_bool("ipv6_enable", false),
	}
end

local function decorate_summary(out)
	if type(out) ~= "table" then return out end
	local fav, block = read_marks()
	out.marks = { fav = keys_array(fav), block = keys_array(block) }
	if type(out.nodes) == "table" then
		local ods = read_ods()
		for name, nd in pairs(out.nodes) do
			if type(nd) == "table" then nd.ods = ods[name] or J.null end
		end
	end
	out.adv = adv_status()
	return out
end

local function summary_base(force)
	if not force then
		local cached = read_cache()
		if cached then return cached end
	end

	local cfg = api_config()
	if not cfg then
		return { ok = false, running = false, error = "no_config", ts = os.time() }
	end
	local res, err = api_call(cfg, "GET", "/proxies", nil, 5)
	if not res then
		return {
			ok = false, running = false,
			error = (err == "timeout" and "timeout" or "clash_down"),
			ts = os.time(),
		}
	end
	if res.status ~= 200 or type(res.data) ~= "table" or type(res.data.proxies) ~= "table" then
		return { ok = false, running = true, error = "upstream_error", status = res.status, ts = os.time() }
	end

	local mode = nil
	local cres = api_call(cfg, "GET", "/configs", nil, 3)
	if cres and cres.status == 200 and type(cres.data) == "table" and type(cres.data.mode) == "string" then
		mode = cres.data.mode
	end

	local groups, nodes = normalize(res.data.proxies, mode)
	local out = {
		ok = true,
		running = true,
		ts = os.time(),
		mode = mode or J.null,
		groups = groups,
		nodes = nodes,
	}
	local encoded = J.encode(out)
	if #encoded < 2 * 1024 * 1024 then
		U.writefile(CACHE_FILE, tostring(out.ts) .. "\n" .. encoded)
	end
	return out
end

function M.summary(force)
	local ok, res = pcall(summary_base, force == true)
	if not ok or type(res) ~= "table" then
		return { ok = false, running = false, error = "internal", ts = os.time() }
	end
	return decorate_summary(res)
end

-- Lightweight lookup of a group's live selected node straight from mihomo.
-- Used by media view so "current" stays accurate after manual switches.
function M.group_now(group)
	if not valid_text(group, 200) then return nil end
	local cfg = api_config()
	if not cfg then return nil end
	local res = api_call(cfg, "GET", "/proxies/" .. urlenc(group), nil, 3)
	if res and res.status == 200 and type(res.data) == "table" and type(res.data.now) == "string" then
		return res.data.now
	end
	return nil
end

function M.select(group, name)
	if not valid_text(group, 200) or not valid_text(name, 300) then
		return { ok = false, error = "bad_request" }
	end
	-- ocspeed's block marks only keep a node out of automatic tests; manual
	-- selection (including selecting a blocked node) is always allowed.
	local cfg = api_config()
	if not cfg then return { ok = false, error = "clash_down" } end

	local res, err = api_call(cfg, "GET", "/proxies", nil, 5)
	if not res then
		return { ok = false, error = (err == "timeout" and "timeout" or "clash_down") }
	end
	local proxies = res.status == 200 and type(res.data) == "table" and res.data.proxies or nil
	if type(proxies) ~= "table" then return { ok = false, error = "upstream_error" } end

	local target = proxies[group]
	if type(target) ~= "table" then return { ok = false, error = "bad_group" } end
	if not MANUAL_GROUP_TYPES[target.type] then return { ok = false, error = "readonly_group" } end
	local member = false
	if type(target.all) == "table" then
		for _, m in ipairs(target.all) do
			if m == name then member = true break end
		end
	end
	if not member then return { ok = false, error = "bad_node" } end

	local put, perr = api_call(cfg, "PUT", "/proxies/" .. urlenc(group), { name = name }, 8)
	if not put then
		return { ok = false, error = (perr == "timeout" and "timeout" or "clash_down") }
	end
	if put.status ~= 204 and put.status ~= 200 and put.status ~= 201 then
		return { ok = false, error = "upstream_error", status = put.status }
	end
	invalidate_cache()
	return { ok = true, group = group, now = name }
end

local function rate_check(stamp, min_interval)
	local now = os.time()
	local last = U.read_num(stamp)
	if last and now - last < min_interval then
		return false, min_interval - (now - last)
	end
	return true
end

function M.delay(group, name)
	if not valid_text(group, 200) then return { ok = false, error = "bad_request" } end
	if name ~= nil and name ~= J.null and name ~= "" then
		if not valid_text(name, 300) then return { ok = false, error = "bad_request" } end
	else
		name = nil
	end
	-- Manual latency tests work for every node, including blocked ones.

	local stamp = name and STAMP_NODE or STAMP_GROUP
	local okrate, retry = rate_check(stamp, name and 1 or 3)
	if not okrate then
		return { ok = false, error = "rate_limited", retry_after = retry }
	end

	local cfg = api_config()
	if not cfg then return { ok = false, error = "clash_down" } end
	local res, err = api_call(cfg, "GET", "/proxies", nil, 5)
	if not res then
		return { ok = false, error = (err == "timeout" and "timeout" or "clash_down") }
	end
	local proxies = res.status == 200 and type(res.data) == "table" and res.data.proxies or nil
	if type(proxies) ~= "table" then return { ok = false, error = "upstream_error" } end

	local target = proxies[group]
	if type(target) ~= "table" then return { ok = false, error = "bad_group" } end

	local q = "?url=" .. urlenc(DELAY_URL) .. "&timeout=" .. tostring(DELAY_TIMEOUT_MS)
	if name then
		local member = false
		if type(target.all) == "table" then
			for _, m in ipairs(target.all) do
				if m == name then member = true break end
			end
		end
		if not member then return { ok = false, error = "bad_node" } end
		U.writefile(stamp, tostring(os.time()))
		local r, e2 = api_call(cfg, "GET", "/proxies/" .. urlenc(name) .. "/delay" .. q, nil, 20)
		if not r then
			return { ok = false, error = (e2 == "timeout" and "timeout" or "clash_down") }
		end
		if r.status ~= 200 then
			-- mihomo answers 503/408/504 when a single-node delay probe fails.
			if r.status == 408 or r.status == 504 or r.status == 503 then
				invalidate_cache()
				return { ok = true, delays = J.obj({}), testedAt = os.time() }
			end
			return { ok = false, error = "upstream_error", status = r.status }
		end
		local d = type(r.data) == "table" and tonumber(r.data.delay) or nil
		local delays = J.obj({})
		if d and d > 0 then delays[name] = math.floor(d) end
		invalidate_cache()
		return { ok = true, delays = delays, testedAt = os.time() }
	end

	U.writefile(stamp, tostring(os.time()))
	local r, e2 = api_call(cfg, "GET", "/group/" .. urlenc(group) .. "/delay" .. q, nil, 25)
	if not r then
		return { ok = false, error = (e2 == "timeout" and "timeout" or "clash_down") }
	end
	if r.status ~= 200 then
		if r.status == 408 or r.status == 504 then return { ok = false, error = "timeout" } end
		return { ok = false, error = "upstream_error", status = r.status }
	end
	local delays = J.obj({})
	if type(r.data) == "table" then
		for k, v in pairs(r.data) do
			local d = tonumber(v)
			if type(k) == "string" and d and d > 0 then delays[k] = math.floor(d) end
		end
	end
	invalidate_cache()
	return { ok = true, delays = delays, testedAt = os.time() }
end

local ADV_STAMP = "/tmp/carbon10086-oc-adv.stamp"
local ADV_MODES = { rule = true, global = true, direct = true }
local ADV_CHINA = { ["0"] = true, ["1"] = true, ["2"] = true }
local ADV_BOOLS = { "router_self_proxy", "enable_udp_proxy", "disable_udp_quic", "ipv6_enable" }

local function adv_truthy(v)
	return v == true or v == 1 or v == "1" or v == "true"
end

local function auto_test_busy()
	local fs = require "nixio.fs"
	if fs.access("/tmp/ocspeed/lock") then return true end
	local raw = U.readfile("/etc/openclash-helper/running")
	if raw then
		local ts = tonumber((raw:gsub("%s+", "")))
		if ts and os.time() - ts <= 900 then return true end
	end
	return false
end

-- POST /carbon-api/openclash-advanced: change a small whitelist of OpenClash
-- settings. proxy_mode is applied live through the local mihomo API (and
-- persisted in UCI); TUN / China-IP-route / traffic flags need an OpenClash
-- restart, which is started in the background (fixed command, no user input).
function M.advanced(body)
	if type(body) ~= "table" then return { ok = false, error = "bad_request" } end
	local cur = uci_cursor()
	if not cur then return { ok = false, error = "unavailable" } end
	local before = adv_status()
	local updates = {}
	local n = 0

	if body.proxy_mode ~= nil then
		local v = tostring(body.proxy_mode)
		if not ADV_MODES[v] then return { ok = false, error = "bad_request" } end
		if v ~= before.proxy_mode then updates.proxy_mode = v; n = n + 1 end
	end

	if body.tun ~= nil then
		local want = adv_truthy(body.tun)
		local target = want and (before.base_mode .. "-tun") or before.base_mode
		if target ~= before.en_mode then
			updates.en_mode = target
			n = n + 1
			if want and (before.stack_type == "" or before.stack_type == "mips") then
				updates.stack_type = "mixed"
			end
		end
	end

	if body.china_ip_route ~= nil then
		local v = tostring(body.china_ip_route)
		if not ADV_CHINA[v] then return { ok = false, error = "bad_request" } end
		if v ~= before.china_ip_route then updates.china_ip_route = v; n = n + 1 end
	end

	for _, k in ipairs(ADV_BOOLS) do
		if body[k] ~= nil then
			local want = adv_truthy(body[k]) and "1" or "0"
			local has = before[k] and "1" or "0"
			if want ~= has then updates[k] = want; n = n + 1 end
		end
	end

	if n == 0 then
		return { ok = true, changed = 0, restarting = false, live = false, proxy_mode = before.proxy_mode, adv = before }
	end

	local need_restart = false
	for k in pairs(updates) do
		if k ~= "proxy_mode" then need_restart = true break end
	end

	if need_restart then
		if auto_test_busy() then return { ok = false, error = "busy" } end
		local now = os.time()
		local last = U.read_num(ADV_STAMP)
		if last and now - last < 8 then
			return { ok = false, error = "rate_limited", retry_after = 8 - (now - last) }
		end
	end

	for k, v in pairs(updates) do cur:set("openclash", "config", k, v) end
	local okc = pcall(cur.commit, cur, "openclash")
	if not okc then return { ok = false, error = "commit_failed" } end
	invalidate_cache()
	local after = adv_status()

	if not need_restart then
		local live = false
		local cfg = api_config()
		if cfg and updates.proxy_mode then
			local r = api_call(cfg, "PATCH", "/configs", { mode = updates.proxy_mode }, 5)
			if r and (r.status == 204 or r.status == 200) then live = true end
		end
		invalidate_cache()
		return { ok = true, changed = n, restarting = false, live = live, proxy_mode = after.proxy_mode, adv = after }
	end

	local restarting = false
	if uci_get("enable") == "1" then
		U.writefile(ADV_STAMP, tostring(os.time()))
		os.execute("( /etc/init.d/openclash restart ) >/tmp/carbon10086-oc-adv.log 2>&1 &")
		restarting = true
		invalidate_cache()
	end
	return { ok = true, changed = n, restarting = restarting, live = false, proxy_mode = after.proxy_mode, adv = after }
end

local SERVICE_STAMP = "/tmp/carbon10086-oc-svc.stamp"

-- Start / stop the local OpenClash service (the switch on the Earth card).
-- The init script runs in the background so the request returns at once; the
-- browser then polls /openclash until `running` matches the requested state.
function M.service(op)
	op = trim(op)
	if op ~= "start" and op ~= "stop" then
		return { ok = false, error = "bad_request" }
	end
	local now = os.time()
	-- Throttle repeated requests of the same action only, so flipping the
	-- switch off and straight back on is never rejected as "busy".
	local stamp = SERVICE_STAMP .. "." .. op
	local last = U.read_num(stamp)
	if last and now - last < 10 then
		return { ok = false, error = "busy", retry_after = 10 - (now - last) }
	end
	U.writefile(stamp, tostring(now))
	local enable = (op == "start") and "1" or "0"
	local cmd = string.format(
		"( uci -q set openclash.config.enable=%s && uci -q commit openclash && /etc/init.d/openclash %s ) >/tmp/carbon10086-oc-svc.log 2>&1 &",
		enable, op)
	os.execute(cmd)
	invalidate_cache()
	return { ok = true, action = op, pending = true }
end

return M
