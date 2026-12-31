-- Carbon theme settings persistence, ported from luci.carbon_update.
local M = {}

local J = require "carbon10086.json"
local U = require "carbon10086.util"
local fs = require "nixio.fs"

local CONFIG = "carbon"
local CONFIG_FILE = "/etc/config/carbon"
local LOGO_MAX = 262144

local function new_cursor()
	local ok, m = pcall(require, "luci.model.uci")
	if not ok or type(m) ~= "table" then return nil end
	local okc, cur = pcall(m.cursor)
	if not okc then return nil end
	return cur
end

local function home_path(rel)
	local root = U.instance_root()
	return root .. "/www/luci-static/carbon/" .. rel
end

local function logo_dir()
	return home_path("custom")
end

function M.go(...)
	local ok, http = pcall(require, "luci.http")
	local okd, dsp = pcall(require, "luci.dispatcher")
	if ok and okd then
		http.redirect(dsp.build_url(...))
	end
end

local function ensure_config_file()
	if not fs.access(CONFIG_FILE) then
		local w = fs.writefile(CONFIG_FILE, "")
		if w == nil then return false end
	end
	return true
end

local function uci_get(config, section, option)
	local cur = new_cursor()
	if not cur then return nil end
	local ok, v
	if option == nil then
		-- cur:get(config, section) returns the section type (or nil)
		ok, v = pcall(cur.get, cur, config, section)
	else
		ok, v = pcall(cur.get, cur, config, section, option)
	end
	if ok then return v end
	return nil
end

local function commit_with_revert(cur, config)
	local okc, res = pcall(cur.commit, cur, config)
	if not okc or res == false then
		pcall(cur.revert, cur, config)
		return false
	end
	return true
end

local function is_null(v)
	return v == nil or type(v) == "userdata"
end

local function bit_str(v)
	if v == true then return "1" end
	if v == false then return "0" end
	if type(v) == "number" then
		if v == 0 then return "0" elseif v == 1 then return "1" end
		return nil
	end
	if type(v) == "string" and (v == "0" or v == "1") then return v end
	return nil
end

local function set_home_enabled(value)
	local v = bit_str(value)
	if not v then return nil, "invalid_home" end
	if not ensure_config_file() then return nil, "state" end
	local cur = new_cursor()
	if not cur then return nil, "state" end
	local ok = cur:set(CONFIG, "home", "home")
	ok = ok and cur:set(CONFIG, "home", "enabled", v)
	if not ok or not commit_with_revert(cur, CONFIG) then
		return nil, "state"
	end
	return { ok = true, default_home = (v == "1") }, nil
end

local function set_width_value(value)
	if type(value) ~= "string" or (value ~= "standard" and value ~= "full") then
		return nil, "invalid_width"
	end
	if not ensure_config_file() then return nil, "state" end
	local cur = new_cursor()
	if not cur then return nil, "state" end
	local ok = cur:set(CONFIG, "layout", "layout")
	ok = ok and cur:set(CONFIG, "layout", "content_width", value)
	if not ok or not commit_with_revert(cur, CONFIG) then
		return nil, "state"
	end
	return { ok = true, content_width = value }, nil
end

local function dash_chars_ok(s)
	if type(s) ~= "string" then return false end
	if #s < 1 or #s > 256 then return false end
	return s:match("^[A-Za-z0-9._:@ -]+$") ~= nil
end

local function menu_chars_ok(s)
	if type(s) ~= "string" then return false end
	if #s < 1 or #s > 1024 then return false end
	return s:match("^[A-Za-z0-9._/ -]+$") ~= nil
end

local function menu_path_ok(tok)
	if type(tok) ~= "string" then return false end
	if tok == "none" or tok == "logout" or tok:sub(1, 7) == "logout/" then return false end
	if tok:find("..", 1, true) then return false end
	local segs = {}
	for seg in (tok .. "/"):gmatch("([^/]*)/") do
		segs[#segs + 1] = seg
	end
	if #segs < 1 or #segs > 2 then return false end
	for _, seg in ipairs(segs) do
		if #seg < 1 or #seg > 64 then return false end
		if not seg:match("^[A-Za-z0-9_-][A-Za-z0-9._-]*$") then return false end
	end
	return true
end

function M.set_dashboard(req)
	req = type(req) == "table" and req or {}
	local action = req.action
	if is_null(action) or action == "" then action = "set" end
	if action == "reset" then
		local cur = new_cursor()
		if not cur then return { error = "state" } end
		if fs.access(CONFIG_FILE) then
			pcall(cur.load, cur, CONFIG)
			cur:delete(CONFIG, "dashboard")
			if not commit_with_revert(cur, CONFIG) then
				return { error = "state" }
			end
		end
		return { ok = true, dashboard_custom = false }
	end
	if action ~= "set" then return { error = "invalid_dashboard" } end

	local hero = bit_str(req.hero)
	if not hero then return { error = "invalid_dashboard" } end
	local topology, has_topo, topo_cnt = nil, false, 0
	if not is_null(req.topology) and req.topology ~= "" then
		topology = bit_str(req.topology)
		if not topology then return { error = "invalid_dashboard" } end
		has_topo = true
		topo_cnt = tonumber(topology) or 0
	end
	local sections, monitor, tiles, details = req.sections, req.monitor, req.tiles, req.details
	if not (dash_chars_ok(sections) and dash_chars_ok(monitor) and dash_chars_ok(tiles) and dash_chars_ok(details)) then
		return { error = "invalid_dashboard" }
	end

	-- sections: exact 4-token permutation with topology, else legacy 3-token
	local sec_tokens = U.split_ws(sections)
	local sec_seen, sec_norm = {}, {}
	for _, tok in ipairs(sec_tokens) do
		local allowed
		if has_topo then
			allowed = (tok == "topology" or tok == "monitor" or tok == "tiles" or tok == "details")
		else
			allowed = (tok == "monitor" or tok == "tiles" or tok == "details")
		end
		if not allowed or sec_seen[tok] then return { error = "invalid_dashboard" } end
		sec_seen[tok] = true
		sec_norm[#sec_norm + 1] = tok
	end
	if has_topo and #sec_tokens ~= 4 then return { error = "invalid_dashboard" } end
	if not has_topo and #sec_tokens ~= 3 then return { error = "invalid_dashboard" } end

	-- monitor: none OR up to 4 traffic:<dev> and at most 1 resources
	local mon_norm, mon_cnt = "none", 0
	if monitor ~= "none" then
		local t_cnt, r_cnt, toks = 0, 0, U.split_ws(monitor)
		if #toks == 0 then return { error = "invalid_dashboard" } end
		for _, tok in ipairs(toks) do
			if tok == "resources" then
				if r_cnt ~= 0 then return { error = "invalid_dashboard" } end
				r_cnt = 1
			elseif tok:sub(1, 8) == "traffic:" then
				local dev = tok:sub(9)
				if not (t_cnt < 4 and #dev >= 1 and #dev <= 32 and dev:match("^[A-Za-z0-9._:@-]+$")) then
					return { error = "invalid_dashboard" }
				end
				t_cnt = t_cnt + 1
			else
				return { error = "invalid_dashboard" }
			end
		end
		mon_norm = table.concat(toks, " ")
		mon_cnt = #toks
	end

	-- tiles: none OR unique subset of built-in tiles
	local tile_norm, tile_cnt = "none", 0
	if tiles ~= "none" then
		local seen, toks = {}, U.split_ws(tiles)
		for _, tok in ipairs(toks) do
			if not (tok == "devices" or tok == "connections" or tok == "load" or tok == "uptime" or tok == "wifi" or tok == "temp") then
				return { error = "invalid_dashboard" }
			end
			if seen[tok] then return { error = "invalid_dashboard" } end
			seen[tok] = true
		end
		if #toks == 0 then return { error = "invalid_dashboard" } end
		tile_norm = table.concat(toks, " ")
		tile_cnt = #toks
	end

	-- details: none OR unique subset of built-in detail cards
	local det_norm, det_cnt = "none", 0
	if details ~= "none" then
		local seen, toks = {}, U.split_ws(details)
		for _, tok in ipairs(toks) do
			if not (tok == "clients" or tok == "wireless" or tok == "interfaces") then
				return { error = "invalid_dashboard" }
			end
			if seen[tok] then return { error = "invalid_dashboard" } end
			seen[tok] = true
		end
		if #toks == 0 then return { error = "invalid_dashboard" } end
		det_norm = table.concat(toks, " ")
		det_cnt = #toks
	end

	local sec_cnt = #sec_norm
	if (tonumber(hero) + topo_cnt + mon_cnt + tile_cnt + det_cnt) < 1 then
		return { error = "invalid_dashboard" }
	end

	if not ensure_config_file() then return { error = "state" } end
	local cur = new_cursor()
	if not cur then return { error = "state" } end
	local ok = cur:set(CONFIG, "dashboard", "dashboard")
	ok = ok and cur:set(CONFIG, "dashboard", "hero", hero)
	ok = ok and cur:set(CONFIG, "dashboard", "sections", table.concat(sec_norm, " "))
	ok = ok and cur:set(CONFIG, "dashboard", "monitor", mon_norm)
	ok = ok and cur:set(CONFIG, "dashboard", "tiles", tile_norm)
	ok = ok and cur:set(CONFIG, "dashboard", "details", det_norm)
	if has_topo then
		ok = ok and cur:set(CONFIG, "dashboard", "topology", topology)
	elseif cur:get(CONFIG, "dashboard", "topology") ~= nil then
		ok = ok and cur:delete(CONFIG, "dashboard", "topology")
	end
	if not ok or not commit_with_revert(cur, CONFIG) then
		return { error = "state" }
	end
	local res = {
		ok = true,
		dashboard_custom = true,
		hero = hero,
		sections = table.concat(sec_norm, " "),
		monitor = mon_norm,
		tiles = tile_norm,
		details = det_norm,
	}
	if has_topo then res.topology = topology end
	return res
end

function M.set_simple_menu(req)
	req = type(req) == "table" and req or {}
	local action = req.action
	if is_null(action) or action == "" then action = "set" end
	if action == "reset" then
		local cur = new_cursor()
		if not cur then return { error = "state" } end
		if fs.access(CONFIG_FILE) then
			pcall(cur.load, cur, CONFIG)
			cur:delete(CONFIG, "simple_menu")
			if not commit_with_revert(cur, CONFIG) then
				return { error = "state" }
			end
		end
		return { ok = true, simple_menu_custom = false }
	end
	if action ~= "set" then return { error = "invalid_simple_menu" } end

	local common, system = req.common, req.system
	if not (menu_chars_ok(common) and menu_chars_ok(system)) then
		return { error = "invalid_simple_menu" }
	end

	local seen, total = {}, 0
	local function parse_group(raw)
		if raw == "none" then return "none", 0 end
		local toks = U.split_ws(raw)
		if #toks == 0 then return nil end
		for _, tok in ipairs(toks) do
			if not menu_path_ok(tok) then return nil end
			if seen[tok] then return nil end
			seen[tok] = true
			total = total + 1
			if total > 32 then return nil end
		end
		return table.concat(toks, " "), #toks
	end

	local com_norm, com_cnt = parse_group(common)
	if not com_norm then return { error = "invalid_simple_menu" } end
	local sys_norm, sys_cnt = parse_group(system)
	if not sys_norm then return { error = "invalid_simple_menu" } end
	if (com_cnt + sys_cnt) < 1 then return { error = "invalid_simple_menu" } end

	if not ensure_config_file() then return { error = "state" } end
	local cur = new_cursor()
	if not cur then return { error = "state" } end
	local ok = cur:set(CONFIG, "simple_menu", "simple_menu")
	ok = ok and cur:set(CONFIG, "simple_menu", "common", com_norm)
	ok = ok and cur:set(CONFIG, "simple_menu", "system", sys_norm)
	if not ok or not commit_with_revert(cur, CONFIG) then
		return { error = "state" }
	end
	return { ok = true, simple_menu_custom = true, common = com_norm, system = sys_norm }
end

function M.set_settings(req)
	req = type(req) == "table" and req or {}
	local has_home = (req.default_home ~= nil) or (req.enabled ~= nil)
	local has_width = (req.content_width ~= nil) or (req.width ~= nil)
	if not has_home and not has_width then
		return { ok = false, error = "invalid" }
	end
	if has_home then
		local v = req.default_home
		if v == nil then v = req.enabled end
		local res, err = set_home_enabled(v)
		if not res then return { ok = false, error = err } end
	end
	if has_width then
		local v = req.content_width
		if v == nil then v = req.width end
		local res, err = set_width_value(v)
		if not res then return { ok = false, error = err } end
	end
	local st = M.status()
	return {
		ok = true,
		default_home = st.default_home,
		content_width = st.content_width,
	}
end

function M.languages()
	local cur = new_cursor()
	local langs = {}
	if cur then
		local ok, t = pcall(cur.get_all, cur, "luci", "languages")
		if ok and type(t) == "table" then langs = t end
	end
	local codes = {}
	for k, label in pairs(langs) do
		if type(k) == "string" and k:sub(1, 1) ~= "." and k ~= "en" and type(label) == "string" then
			local shape_ok = k:match("^[A-Za-z][A-Za-z][A-Za-z]?$") or k:match("^[A-Za-z][A-Za-z][A-Za-z]?[_-][A-Za-z0-9]+$")
			if shape_ok then
				local base = k:gsub("_", "-")
				if fs.access("/usr/lib/lua/luci/i18n/base." .. base .. ".lmo")
					or fs.access("/usr/lib/lua/luci/i18n/base." .. k .. ".lmo") then
					codes[#codes + 1] = k
				end
			end
		end
	end
	table.sort(codes)

	local zh_count = 0
	for _, k in ipairs(codes) do
		if k:lower():match("^zh") then zh_count = zh_count + 1 end
	end

	local options = { { code = "en", label = "English", short = "EN" } }
	for _, k in ipairs(codes) do
		local label = langs[k] and tostring(langs[k]) or k
		label = label:gsub("%s*%b()%s*$", "")
		label = U.trim(label)
		if label == "" then label = k end
		local short
		local lk = k:lower()
		if lk:match("^zh") then
			if zh_count > 1 then
				if lk:match("hant") or lk:match("tw") or lk:match("hk") or lk:match("mo") then
					short = "繁"
				else
					short = "简"
				end
			else
				short = "中"
			end
		else
			short = k:sub(1, 2):upper()
		end
		options[#options + 1] = { code = k, label = label, short = short }
	end

	local lang = nil
	if cur then
		local ok, v = pcall(cur.get, cur, "luci", "main", "lang")
		if ok then lang = v end
	end
	local selected = "auto"
	if type(lang) == "string" and lang ~= "" then
		if lang == "auto" then
			selected = "auto"
		else
			for _, o in ipairs(options) do
				if o.code == lang then selected = lang break end
			end
		end
	end
	return { options = J.arr(options), selected = selected }
end

function M.set_language(lang)
	if type(lang) ~= "string" or lang == "" then
		return { ok = false, error = "invalid_lang" }
	end
	if lang ~= "auto" then
		local info = M.languages()
		local found = false
		for _, o in ipairs(info.options or {}) do
			if o.code == lang then found = true break end
		end
		if not found then return { ok = false, error = "invalid_lang" } end
	end
	local cur = new_cursor()
	if not cur then return { ok = false, error = "state" } end
	pcall(cur.load, cur, "luci")
	local ok1 = cur:set("luci", "main", "lang", lang)
	if not ok1 or not commit_with_revert(cur, "luci") then
		return { ok = false, error = "state" }
	end
	return { ok = true, lang = lang }
end

-- ---- custom logo ---------------------------------------------------------

function M.logo_url()
	local dir = logo_dir()
	for _, ext in ipairs({ "svg", "png", "webp", "jpg", "gif" }) do
		local path = dir .. "/logo." .. ext
		local lst = fs.lstat and fs.lstat(path) or fs.stat(path)
		if lst and (lst.type == "reg" or lst.type == "file") then
			local st = fs.stat(path)
			local mt = st and tonumber(st.mtime) or nil
			if mt then
				return "/luci-static/carbon/custom/logo." .. ext .. "?v=" .. string.format("%.0f", mt)
			end
			return "/luci-static/carbon/custom/logo." .. ext
		end
	end
	return nil
end

local function detect_type(data)
	if data:sub(1, 6) == "GIF87a" or data:sub(1, 6) == "GIF89a" then return "gif" end
	if data:sub(1, 4) == "RIFF" and data:sub(9, 12) == "WEBP" then return "webp" end
	if data:sub(1, 8) == "\137PNG\r\n\26\n" then return "png" end
	if data:sub(1, 3) == "\255\216\255" then return "jpg" end
	local head = data:sub(1, 4096):lower()
	if head:find("<svg", 1, true) then return "svg" end
	return nil
end

local function svg_safe(data)
	local flat = data:gsub("[A-Z\n\r\t]", function(c)
		if c == "\n" or c == "\r" or c == "\t" then return " " end
		return c:lower()
	end)
	for _, needle in ipairs({
		"<script", "<foreignobject", "<iframe", "<embed", "<object", "<!entity",
		"<handler", "javascript:", "vbscript:", "&#", "<a ", "<a/", "<a>",
		"<set ", "<set/", "<set>", "<animate ", "<animate/", "<animate>",
	}) do
		if flat:find(needle, 1, true) then return false end
	end
	if flat:find("[^a-z0-9_:.%-]on[a-z]+%s*=") then return false end
	local pos = 1
	while true do
		local s, e, uri = flat:find("data: *[a-z0-9/+.-]*", pos)
		if not s then break end
		if not uri:match("^data: *image/(png|jpeg|jpg|gif|webp)$") then
			return false
		end
		pos = e + 1
	end
	return true
end

function M.set_logo_data(data)
	if type(data) ~= "string" then return { ok = false, error = "logo_missing" } end
	local size = #data
	if size <= 0 or size > LOGO_MAX then return { ok = false, error = "logo_size" } end
	local ext = detect_type(data)
	if not ext then return { ok = false, error = "logo_type" } end
	if ext == "svg" and not svg_safe(data) then return { ok = false, error = "logo_unsafe" } end

	local dir = logo_dir()
	local st = fs.lstat and fs.lstat(dir) or fs.stat(dir)
	if st then
		if st.type ~= "dir" then return { ok = false, error = "state" } end
	else
		local ok_dir = fs.mkdir(dir, "755")
		if not ok_dir then return { ok = false, error = "state" } end
		pcall(fs.chmod, dir, "755")
	end

	local newp = dir .. "/.logo.new"
	local w = fs.writefile(newp, data)
	if w == nil then return { ok = false, error = "state" } end
	pcall(fs.chmod, newp, "644")
	for _, e in ipairs({ "svg", "png", "webp", "jpg", "gif" }) do
		if e ~= ext then pcall(fs.unlink, dir .. "/logo." .. e) end
	end
	local dest = dir .. "/logo." .. ext
	local okm = os.rename(newp, dest)
	if not okm then return { ok = false, error = "state" } end
	pcall(fs.chmod, dest, "644")
	return { ok = true, logo = M.logo_url() or "" }
end

function M.reset_logo()
	local dir = logo_dir()
	for _, e in ipairs({ "svg", "png", "webp", "jpg", "gif" }) do
		pcall(fs.unlink, dir .. "/logo." .. e)
	end
	pcall(fs.unlink, dir .. "/.logo.new")
	if fs.stat(dir) then pcall(fs.rmdir, dir) end
	return { ok = true, logo = "" }
end

function M.get_theme()
	local v = uci_get(CONFIG, "theme", "name")
	if v == "nradio" then return "nradio" end
	return "carbon"
end

function M.set_theme(name)
	if name ~= "carbon" and name ~= "nradio" then
		return false, "invalid_theme"
	end
	if not ensure_config_file() then return false, "state" end
	local cur = new_cursor()
	if not cur then return false, "state" end
	local ok = cur:set(CONFIG, "theme", "theme")
	ok = ok and cur:set(CONFIG, "theme", "name", name)
	if not ok or not commit_with_revert(cur, CONFIG) then
		return false, "state"
	end
	return true
end

function M.status()
	local dh = (uci_get(CONFIG, "home", "enabled") == "1")
	local cw = (uci_get(CONFIG, "layout", "content_width") == "full") and "full" or "standard"
	local dash_custom = uci_get(CONFIG, "dashboard") ~= nil
	local menu_custom = uci_get(CONFIG, "simple_menu") ~= nil
	local root = U.instance_root()
	local version = U.trim(U.readfile(root .. "/usr/share/carbon/version") or "1.2.6-r1")
	return {
		default_home = dh,
		content_width = cw,
		dashboard_custom = dash_custom,
		simple_menu_custom = menu_custom,
		logo = M.logo_url() or "",
		version = version,
	}
end

return M
