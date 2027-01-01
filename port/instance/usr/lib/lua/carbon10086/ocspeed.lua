-- Read-only ocspeed status and media/AI latency summary for the Earth card,
-- plus a guarded launcher for the fixed speedswitch.sh entry point.
-- Only local JSON/progress files are read here; no credentials are touched.
local M = {}

local J = require "carbon10086.json"
local U = require "carbon10086.util"

local SCRIPT = "/usr/libexec/openclash-helper/speedswitch.sh"
local DIR = "/tmp/ocspeed"
local DATA = "/etc/openclash-helper"
local PROGRESS_FILE = DIR .. "/progress.json"
local LOCK_DIR = DIR .. "/lock"
local RUNNING_FILE = DATA .. "/running"
local LAST_RUN_FILE = DATA .. "/last_run"
local STATUS_FILE = DATA .. "/status.json"
local SITES_FILE = DATA .. "/sites.json"
local NODES_FILE = DATA .. "/nodes.json"
local MARKS_FILE = DATA .. "/node_marks.json"
local GEMINI_FILE = DATA .. "/gemini_state"
local RUN_STAMP = "/tmp/carbon10086-ocspeed-run.stamp"
local UCI_FILE = "/etc/config/ocspeed"

local RUNNING_MAX = 900
local RUN_RATE_LIMIT = 2
-- mihomo group-delay answers near the probe timeout (curl -m 5s / 6s) when a
-- node cannot reach a site; treat values at/above this as timeouts.
local SITE_TIMEOUT_MS = 4900
local DEFAULT_SITES = "https://www.youtube.com|https://www.netflix.com|https://www.disneyplus.com|https://gemini.google.com|https://chatgpt.com|https://claude.ai"

local SITE_KNOWN = {
	{ "youtube", "YouTube", "视频" },
	{ "netflix", "Netflix", "流媒体" },
	{ "disneyplus", "Disney+", "流媒体" },
	{ "hulu", "Hulu", "流媒体" },
	{ "primevideo", "Prime Video", "流媒体" },
	{ "hbomax", "HBO Max", "流媒体" },
	{ "max.com", "HBO Max", "流媒体" },
	{ "bilibili", "哔哩哔哩", "视频" },
	{ "iqiyi", "爱奇艺", "视频" },
	{ "youku", "优酷", "视频" },
	{ "v.qq.com", "腾讯视频", "视频" },
	{ "gemini", "Gemini", "AI" },
	{ "chatgpt", "ChatGPT", "AI" },
	{ "openai", "ChatGPT", "AI" },
	{ "claude", "Claude", "AI" },
	{ "perplexity", "Perplexity", "AI" },
	{ "grok", "Grok", "AI" },
	{ "copilot", "Copilot", "AI" },
	{ "baidu", "百度", "其他" },
}

local function uci_get(option)
	local ok, uci = pcall(require, "luci.model.uci")
	if ok and type(uci) == "table" and type(uci.cursor) == "function" then
		local okc, cur = pcall(uci.cursor)
		if okc and cur then
			local okg, v = pcall(cur.get, cur, "ocspeed", "main", option)
			if okg and type(v) == "string" and v ~= "" then return v end
		end
	end
	local text = U.readfile(UCI_FILE)
	if not text then return nil end
	local in_sec = false
	for line in text:gmatch("[^\r\n]+") do
		if line:match("^%s*config%s+ocspeed%s+['\"]?main['\"]?%s*$") then
			in_sec = true
		elseif line:match("^%s*config%s") then
			in_sec = false
		elseif in_sec then
			local k, v = line:match("^%s*option%s+([%w_]+)%s+(.*)$")
			if k == option and v then
				v = U.trim(v)
				local a, b = v:sub(1, 1), v:sub(-1)
				if #v >= 2 and ((a == "'" and b == "'") or (a == '"' and b == '"')) then
					v = v:sub(2, -2)
				end
				if v ~= "" then return v end
			end
		end
	end
	return nil
end

local function read_json(path)
	local raw = U.readfile(path)
	if not raw or #raw == 0 then return nil end
	local obj = J.decode(raw)
	if type(obj) ~= "table" then return nil end
	return obj
end

local function running_fresh()
	local raw = U.readfile(RUNNING_FILE)
	if not raw then return false end
	local ts = tonumber((raw:gsub("%s+", "")))
	if not ts then return false end
	return (os.time() - ts) <= RUNNING_MAX
end

local function is_busy()
	local fs = require "nixio.fs"
	if fs.access(LOCK_DIR) then return true end
	return running_fresh()
end

local function clean_text(v, max)
	if type(v) ~= "string" then return "" end
	v = v:gsub("[%z\1-\31\127]", " "):gsub("^%s+", ""):gsub("%s+$", "")
	if max and #v > max then return "" end
	return v
end

local function progress_info()
	local d = read_json(PROGRESS_FILE) or {}
	local pct = tonumber(d.pct) or 0
	pct = math.floor(pct)
	if pct < 0 then pct = 0 elseif pct > 100 then pct = 100 end
	local phase = clean_text(d.phase, 24)
	if phase == "" then phase = "idle" end
	local msg = clean_text(d.msg, 160)
	return phase, msg, pct
end

-- GET /carbon-api/ocspeed: tiny status for the header button (no logs/settings).
function M.status()
	local busy = is_busy()
	local phase, msg, pct = progress_info()
	if busy and (phase == "idle" or phase == "") then
		phase = "start"
		pct = 3
		msg = ""
	end
	local st = read_json(STATUS_FILE)
	local lasts = tonumber(st and st.ts) or 0
	local dur = tonumber(st and st.duration) or 0
	local switched = st and (st.switched == 1 or st.switched == true) or false
	local snow = (st and type(st.now) == "string") and st.now or ""
	-- Scheduled auto-test settings (same UCI values the ocspeed page edits).
	local ivs = tostring(uci_get("interval") or "30"):match("^(%d+)$") or "30"
	local ivn = tonumber(ivs) or 30
	if ivn < 1 or ivn > 1440 then ivn = 30 end
	local grp = uci_get("group") or "宝贝云"
	return {
		ok = true,
		busy = busy,
		phase = phase,
		msg = msg,
		pct = pct,
		enabled = uci_get("enabled") == "1",
		interval = ivn,
		group = grp,
		ts = os.time(),
		last_run = math.floor(U.read_num(LAST_RUN_FILE) or 0),
		status_ts = math.floor(lasts),
		duration = math.floor(dur),
		switched = switched,
		status_now = snow,
	}
end

-- POST /carbon-api/ocspeed-run: start one full ocspeed run in the background.
-- mode == "test" runs the same pipeline (including site caches) without switching nodes.
function M.run(mode)
	if is_busy() then
		local _, _, pct = progress_info()
		return { ok = false, busy = true, error = "busy", pct = pct }
	end
	local now = os.time()
	local last = U.read_num(RUN_STAMP)
	if last and now - last < RUN_RATE_LIMIT then
		return { ok = false, error = "rate_limited", retry_after = RUN_RATE_LIMIT - (now - last) }
	end
	local fs = require "nixio.fs"
	if not fs.access(SCRIPT) then
		return { ok = false, error = "unavailable" }
	end
	U.writefile(RUN_STAMP, tostring(now))
	-- Same invocation as the ocspeed page action_run: the script appends its
	-- own log lines, so do not redirect over /var/log/ocspeed.log (that would
	-- truncate the history the ocspeed page displays).
	local subcmd = (mode == "test") and "test" or "run"
	os.execute("( " .. SCRIPT .. " " .. subcmd .. " >/dev/null 2>&1 & )")
	return { ok = true, started = true, ts = now }
end

-- POST /carbon-api/ocspeed-auto: mirror the ocspeed page header "自动测速"
-- switch by calling the script's fixed enable/disable entry points.
function M.auto(on)
	if type(on) == "string" then on = (on == "1" or on == "true") end
	on = (on == true or on == 1)
	local fs = require "nixio.fs"
	if not fs.access(SCRIPT) then
		return { ok = false, error = "unavailable" }
	end
	os.execute(SCRIPT .. (on and " enable" or " disable") .. " >/dev/null 2>&1")
	local st = M.status()
	st.ok = true
	st.action = on and "enable" or "disable"
	return st
end

-- ---------- media / AI latency summary ----------

local function host_of(url)
	local s = U.trim(url)
	local h = s:match("^[%a][%w+.-]*://([^/?#]+)") or s:match("^([^/?#]+)")
	if not h then return "" end
	h = h:gsub("^[^@]*@", ""):gsub(":%d+$", ""):lower()
	return h
end

local function meta_from_url(url)
	local host = host_of(url)
	for _, row in ipairs(SITE_KNOWN) do
		if host:find(row[1], 1, true) then return row[2], row[3], host end
	end
	local name = host:gsub("^www%.", "")
	if name == "" then name = "站点" end
	return name, "其他", host
end

local function split_sites(raw)
	local out = {}
	for part in tostring(raw or ""):gmatch("[^|]+") do
		local u = U.trim(part)
		if u ~= "" then out[#out + 1] = u end
	end
	return out
end

-- Mirrors speedswitch.sh: tr -c 'A-Za-z0-9' '_' | cut -c1-90 on "group|url".
local function gdelay_key(group, url)
	local k = tostring(group or "") .. "|" .. tostring(url or "")
	k = k:gsub("[^A-Za-z0-9]", "_")
	return k:sub(1, 90)
end

local function read_gdelay(groups, url)
	local fs = require "nixio.fs"
	for _, g in ipairs(groups) do
		if g and g ~= "" then
			local path = DIR .. "/gdelay_" .. gdelay_key(g, url) .. ".json"
			if fs.access(path) then
				local d = read_json(path)
				if type(d) == "table" then
					local ts = tonumber(U.read_num((path:gsub("%.json$", "")) .. ".ts")) or 0
					return d, ts
				end
			end
		end
	end
	return nil, 0
end

local function median(nums)
	local n = #nums
	if n == 0 then return nil end
	table.sort(nums)
	local h = math.floor((n + 1) / 2)
	if n % 2 == 1 then return nums[h] end
	return math.floor((nums[h] + nums[h + 1]) / 2)
end

local function marks_sets()
	local fav, block = {}, {}
	local d = read_json(MARKS_FILE)
	if d then
		if type(d.fav) == "table" then
			for _, n in ipairs(d.fav) do if type(n) == "string" then fav[n] = true end end
		end
		if type(d.block) == "table" then
			for _, n in ipairs(d.block) do if type(n) == "string" then block[n] = true end end
		end
	end
	return fav, block
end

local function gemini_live()
	local raw = U.readfile(GEMINI_FILE)
	if not raw then return nil end
	local kv = {}
	for line in raw:gmatch("[^\r\n]+") do
		local k, v = line:match("^([%w_]+)=(.*)$")
		if k then kv[k] = v end
	end
	local chk = tonumber(kv.last_check)
	if not chk or chk <= 0 then return nil end
	local d = tonumber(kv.last_gemini_delay)
	local okv = kv.cur_gemini_ok == "1" or kv.cur_gemini_ok == "true"
	return {
		ok = okv,
		delay = (d and d > 0) and math.floor(d) or J.null,
		ts = math.floor(chk),
	}
end

-- GET /carbon-api/ocspeed-media: streaming / AI reachability + per-node latency.
function M.media()
	local sj = read_json(SITES_FILE)
	local site_ts = tonumber(sj and sj.ts) or 0
	local group = (sj and type(sj.group) == "string") and sj.group or ""

	local sites = {}
	if sj and type(sj.sites) == "table" and type(sj.urls) == "table" then
		local cats = type(sj.cats) == "table" and sj.cats or {}
		for i = 1, #sj.sites do
			local name, url = sj.sites[i], sj.urls[i]
			if type(name) == "string" and name ~= "" and type(url) == "string" and url ~= "" then
				local cat = (type(cats[i]) == "string" and cats[i] ~= "") and cats[i] or "其他"
				sites[#sites + 1] = { name = name, cat = cat, url = url, host = host_of(url) }
			end
		end
	end
	if #sites == 0 then
		for _, url in ipairs(split_sites(uci_get("sites") or DEFAULT_SITES)) do
			local name, cat, host = meta_from_url(url)
			sites[#sites + 1] = { name = name, cat = cat, url = url, host = host }
		end
	end
	if group == "" then group = uci_get("group") or "宝贝云" end

	local ggroups, seen_g = {}, {}
	for _, g in ipairs({ group, uci_get("group") or "", "宝贝云" }) do
		if g ~= "" and not seen_g[g] then
			seen_g[g] = true
			ggroups[#ggroups + 1] = g
		end
	end

	-- nodes.json: real "ok" nodes form the row set (fake nodes excluded).
	local nd = read_json(NODES_FILE)
	local node_order, node_info, node_seen = {}, {}, {}
	local total_nodes = 0
	if nd and type(nd.nodes) == "table" then
		for _, x in ipairs(nd.nodes) do
			if type(x) == "table" and type(x.n) == "string" and x.n ~= "" then
				total_nodes = total_nodes + 1
				if x.s == "ok" and not node_seen[x.n] then
					node_seen[x.n] = true
					local base = tonumber(x.d)
					node_order[#node_order + 1] = x.n
					node_info[x.n] = {
						t = type(x.t) == "string" and x.t or "",
						d = (base and base > 0) and math.floor(base) or J.null,
					}
				end
			end
		end
	end

	-- sites.json keeps the last run's top-N rows; used when /tmp gdelay is gone.
	local sj_rows, sj_by_name = {}, {}
	if sj and type(sj.data) == "table" then
		for _, row in ipairs(sj.data) do
			if type(row) == "table" and type(row.n) == "string" and row.n ~= "" then
				local vals = {}
				for k = 1, #sites do
					local d = type(row.d) == "table" and tonumber(row.d[k]) or nil
					if d and d > 0 and d < SITE_TIMEOUT_MS then
						vals[k] = math.floor(d)
					else
						vals[k] = nil
					end
				end
				sj_rows[#sj_rows + 1] = { n = row.n, v = vals }
				sj_by_name[row.n] = vals
			end
		end
	end

	local fav, block = marks_sets()
	local st = read_json(STATUS_FILE)
	local cur_now = ""
	local ok_oc, OC = pcall(require, "carbon10086.openclash")
	if ok_oc and OC and type(OC.group_now) == "function" then
		local okn, live_now = pcall(OC.group_now, group)
		if okn and type(live_now) == "string" then cur_now = live_now end
	end
	if cur_now == "" and st and type(st.now) == "string" then cur_now = st.now end

	-- Per-site group-delay detail from /tmp/ocspeed/gdelay_<key>.json.
	local site_g, site_gts, full_count = {}, {}, 0
	for k, s in ipairs(sites) do
		local map, ts = read_gdelay(ggroups, s.url)
		if map then
			site_g[k] = map
			site_gts[k] = ts
			full_count = full_count + 1
		end
	end

	-- Choose matrix rows.
	local row_names = {}
	if #node_order > 0 then
		if full_count == 0 and #sj_rows > 0 then
			-- /tmp cache is gone (e.g. after reboot): only the sampled top rows remain.
			local top_set = {}
			for _, r in ipairs(sj_rows) do top_set[r.n] = true end
			for _, n in ipairs(node_order) do
				if top_set[n] then row_names[#row_names + 1] = n end
			end
		end
		if #row_names == 0 then
			for _, n in ipairs(node_order) do row_names[#row_names + 1] = n end
		end
	else
		-- No nodes.json yet: fall back to the site summary rows.
		for _, r in ipairs(sj_rows) do
			if not node_seen[r.n] then
				node_seen[r.n] = true
				row_names[#row_names + 1] = r.n
				node_info[r.n] = { t = "", d = J.null }
			end
		end
	end

	local n_sites = #sites
	local rows = {}
	for _, name in ipairs(row_names) do
		local info = node_info[name] or { t = "", d = J.null }
		local vals = {}
		local all_ok, ai_ok = {}, {}
		for k = 1, n_sites do
			local v = nil
			if site_g[k] then
				local raw = site_g[k][name]
				local num = type(raw) == "number" and raw or nil
				if num and num > 0 and num < SITE_TIMEOUT_MS then v = math.floor(num) end
			elseif sj_by_name[name] then
				v = sj_by_name[name][k]
			end
			if v then
				vals[k] = v
				all_ok[#all_ok + 1] = v
				if sites[k].cat == "AI" then ai_ok[#ai_ok + 1] = v end
			else
				vals[k] = J.null
			end
		end
		rows[#rows + 1] = {
			n = name,
			t = info.t,
			d = info.d,
			fav = fav[name] == true,
			block = block[name] == true,
			cur = (cur_now ~= "" and cur_now == name),
			v = J.arr(vals),
			ai = (median(ai_ok) or J.null),
			med = (median(all_ok) or J.null),
		}
	end

	-- Per-site aggregates exclude blocked nodes from recommendations.
	local site_out = {}
	local ok_nodes, blocked_nodes = 0, 0
	for _, r in ipairs(rows) do
		if r.block then blocked_nodes = blocked_nodes + 1 else ok_nodes = ok_nodes + 1 end
	end
	for k, s in ipairs(sites) do
		local pairs_list, pool = {}, 0
		for _, r in ipairs(rows) do
			if not r.block then
				pool = pool + 1
				local v = r.v[k]
				if type(v) == "number" then pairs_list[#pairs_list + 1] = { n = r.n, d = v } end
			end
		end
		table.sort(pairs_list, function(a, b)
			if a.d ~= b.d then return a.d < b.d end
			return a.n < b.n
		end)
		local top = J.arr({})
		for i = 1, math.min(3, #pairs_list) do
			top[#top + 1] = { n = pairs_list[i].n, d = pairs_list[i].d }
		end
		local best = J.null
		if pairs_list[1] then best = { n = pairs_list[1].n, d = pairs_list[1].d } end
		local full = site_g[k] ~= nil
		site_out[#site_out + 1] = {
			name = s.name,
			cat = s.cat,
			host = s.host,
			full = full,
			pool = pool,
			avail = #pairs_list,
			timeout = pool - #pairs_list,
			best = best,
			top = top,
			ts = (full and (site_gts[k] or 0) > 0) and math.floor(site_gts[k]) or math.floor(site_ts),
		}
	end

	local ready = (n_sites > 0 and #rows > 0)
	return {
		ok = true,
		ready = ready,
		ts = (site_ts > 0) and math.floor(site_ts) or os.time(),
		group = group,
		now = cur_now ~= "" and cur_now or J.null,
		nodes = { total = total_nodes, ok = #node_order, blocked = blocked_nodes, pool = ok_nodes },
		sites = J.arr(site_out),
		rows = J.arr(rows),
		gemini = gemini_live() or J.null,
	}
end

-- ---------- Real public IP geolocation for the globe origin ----------

local GEO_TTL = 1800
local GEO_STAMP = "/tmp/carbon10086-origin-geo.stamp"

local function valid_public_ipv4(ip)
	if type(ip) ~= "string" or not ip:match("^%d+%.%d+%.%d+%.%d+$") then return false end
	local n = {}
	local i = 0
	for p in ip:gmatch("%d+") do
		i = i + 1
		n[i] = tonumber(p)
		if not n[i] or n[i] < 0 or n[i] > 255 then return false end
	end
	if i ~= 4 then return false end
	if n[1] == 0 or n[1] == 10 or n[1] == 127 or n[1] >= 224 then return false end
	if n[1] == 169 and n[2] == 254 then return false end
	if n[1] == 172 and n[2] >= 16 and n[2] <= 31 then return false end
	if n[1] == 192 and n[2] == 168 then return false end
	if n[1] == 100 and n[2] >= 64 and n[2] <= 127 then return false end
	return true
end

local function curl_text(url)
	-- url is assembled only from fixed literals and a validated IPv4 (digits + dots).
	return U.exec("curl -4 -s --connect-timeout 3 -m 5 -A 'Carbon10086' '" .. url .. "' 2>/dev/null")
end

local function short_isp(text, lang)
	local s = tostring(text or ""):lower()
	local zh = (lang ~= "en")
	if s:find("unicom", 1, true) or s:find("china169", 1, true) then return zh and "联通" or "China Unicom" end
	if s:find("mobile", 1, true) or s:find("cmcc", 1, true) then return zh and "移动" or "China Mobile" end
	if s:find("telecom", 1, true) or s:find("ctcc", 1, true) then return zh and "电信" or "China Telecom" end
	return ""
end

-- GET /carbon-api/ocspeed-origin: real direct (non-proxy) public IPv4 + geo coordinates.
function M.origin_geo(lang, force)
	lang = (lang == "en") and "en" or "zh"
	if type(force) == "string" then force = (force == "1" or force == "true") end
	force = (force == true)
	local cache_file = DIR .. "/origin_geo_" .. lang .. ".json"
	local now = os.time()
	if not force then
		local c = read_json(cache_file)
		if c and tonumber(c.ts) and (now - tonumber(c.ts)) < GEO_TTL then return c end
	end
	local last_try = U.read_num(GEO_STAMP) or 0
	if (now - last_try) < 8 then
		local c = read_json(cache_file)
		if c then return c end
	end
	U.writefile(GEO_STAMP, tostring(now))
	os.execute("mkdir -p " .. DIR .. " >/dev/null 2>&1")

	local ip, raw_isp, hint_place = nil, "", ""
	local raw1 = curl_text("https://myip.ipip.net") or ""
	if raw1 ~= "" then
		local cand = raw1:match("(%d+%.%d+%.%d+%.%d+)")
		if valid_public_ipv4(cand) then ip = cand end
		local tail = raw1:match("来自于：([^%c]+)")
		if tail then
			local toks = {}
			for w in tail:gmatch("%S+") do toks[#toks + 1] = w end
			if #toks >= 1 then raw_isp = toks[#toks] end
			if #toks >= 2 then hint_place = table.concat(toks, " ") end
		end
	end
	if not ip then
		local raw2 = curl_text("http://members.3322.org/dyndns/getip") or ""
		local cand = raw2:match("(%d+%.%d+%.%d+%.%d+)")
		if valid_public_ipv4(cand) then ip = cand end
	end
	if not ip then
		local old = read_json(cache_file)
		if old then return old end
		return { ok = false, error = "no_public_ip" }
	end

	local q_lang = (lang == "zh") and "zh-CN" or "en"
	local out = curl_text("https://ipwho.is/" .. ip .. "?lang=" .. q_lang ..
		"&fields=success,ip,country,country_code,region,city,latitude,longitude,connection")
	local d = out and J.decode(out) or nil
	local lat, lon, city, region, country, isp = nil, nil, "", "", "", ""
	if type(d) == "table" and d.success == true then
		lat = tonumber(d.latitude)
		lon = tonumber(d.longitude)
		if type(d.city) == "string" then city = clean_text(d.city, 40) end
		if type(d.region) == "string" then region = clean_text(d.region, 40) end
		if type(d.country) == "string" then country = clean_text(d.country, 40) end
		if type(d.connection) == "table" then
			isp = short_isp(d.connection.isp or d.connection.org, lang)
		end
	end
	if not lat or not lon or lat < -90 or lat > 90 or lon < -180 or lon > 180 then
		-- Domestic fallback geo API (explicit IP in path, query never exposes proxy exit).
		local out2 = curl_text("http://ip-api.com/json/" .. ip .. "?lang=" .. q_lang ..
			"&fields=status,country,regionName,city,lat,lon")
		local d2 = out2 and J.decode(out2) or nil
		if type(d2) == "table" and d2.status == "success" then
			lat = tonumber(d2.lat)
			lon = tonumber(d2.lon)
			if type(d2.city) == "string" then city = clean_text(d2.city, 40) end
			if type(d2.regionName) == "string" then region = clean_text(d2.regionName, 40) end
			if type(d2.country) == "string" then country = clean_text(d2.country, 40) end
		end
	end
	if not lat or not lon or lat < -90 or lat > 90 or lon < -180 or lon > 180 then
		local old = read_json(cache_file)
		if old then return old end
		return { ok = false, error = "geo_unavailable", ip = ip }
	end
	if isp == "" and raw_isp ~= "" then isp = raw_isp end
	local short_city = city:gsub("市$", ""):gsub(" City$", "")
	local label = short_city ~= "" and short_city or region
	local parts = {}
	for _, v in ipairs({ country, region, city }) do
		if v ~= "" and parts[#parts] ~= v then parts[#parts + 1] = v end
	end
	local place = #parts > 0 and table.concat(parts, " ") or hint_place
	local res = {
		ok = true,
		ip = ip,
		lat = lat,
		lon = lon,
		city = city,
		region = region,
		country = country,
		label = label ~= "" and label or (lang == "zh" and "本地" or "Local"),
		place = place,
		isp = isp,
		ts = now,
	}
	U.writefile(cache_file, J.encode(res))
	return res
end

return M
