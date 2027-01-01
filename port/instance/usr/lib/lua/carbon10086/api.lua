-- Raw CGI JSON API for the Carbon 10086 instance (/cgi-bin/luci/carbon-api/*).
local M = {}

local J = require "carbon10086.json"
local U = require "carbon10086.util"

local REASONS = {
	[200] = "OK",
	[400] = "Bad Request",
	[401] = "Unauthorized",
	[403] = "Forbidden",
	[404] = "Not Found",
	[405] = "Method Not Allowed",
	[413] = "Payload Too Large",
	[500] = "Internal Server Error",
}

local function write_response(code, body)
	io.write("Status: " .. tostring(code) .. " " .. (REASONS[code] or "OK") .. "\r\n")
	io.write("Content-Type: application/json; charset=utf-8\r\n")
	io.write("Cache-Control: no-store\r\n")
	io.write("Content-Length: " .. #body .. "\r\n\r\n")
	io.write(body)
	io.flush()
end

local function json_reply(code, tbl)
	local ok, body = pcall(J.encode, tbl)
	if not ok or type(body) ~= "string" then
		code = 500
		body = '{"error":"encode"}'
	end
	write_response(code or 200, body)
end

local function cookie_value(name)
	local cookie = os.getenv("HTTP_COOKIE") or ""
	for part in (cookie .. ";"):gmatch("([^;]*);") do
		local k, v = part:match("^%s*([^=;%s]+)%s*=%s*(.-)%s*$")
		if k == name then return v end
	end
	return nil
end

local function check_session()
	local sid = cookie_value("carbon10086_sysauth")
	if type(sid) ~= "string" then return false end
	sid = sid:match("^([a-f0-9]+)$")
	if not sid or #sid < 8 then return false end
	local res = U.ubus("session", "get", { ubus_rpc_session = sid })
	if not res or type(res.values) ~= "table" then return false end
	return res.values.user == "root"
end

-- uhttpd does not forward X-Requested-With to CGI; use Origin / Referer
-- (both always sent by browsers on same-origin POST) for CSRF protection.
local function check_post_header()
	local xrw = os.getenv("HTTP_X_REQUESTED_WITH") or ""
	if xrw:lower() == "xmlhttprequest" then return true end
	local host = os.getenv("HTTP_HOST") or ""
	if host == "" then return false end
	local origin = os.getenv("HTTP_ORIGIN") or ""
	if origin ~= "" then
		return origin == ("http://" .. host) or origin == ("https://" .. host)
	end
	local ref = os.getenv("HTTP_REFERER") or ""
	if ref ~= "" then
		local h1, h2 = "http://" .. host, "https://" .. host
		return ref:sub(1, #h1) == h1 or ref:sub(1, #h2) == h2
	end
	return false
end

local function content_length()
	return tonumber(os.getenv("CONTENT_LENGTH") or "0") or 0
end

local function read_body(limit)
	local len = content_length()
	if len <= 0 then return "" end
	if limit and len > limit then return nil, "too_large" end
	return io.read(len) or ""
end

local function parse_json_body()
	local data, err = read_body(1024 * 1024)
	if not data then return nil, "too_large" end
	if data == "" then return {} end
	local obj = J.decode(data)
	if type(obj) ~= "table" then return nil, "invalid_json" end
	return obj
end

local function init_modules()
	return
		require("carbon10086.data"),
		require("carbon10086.wireless"),
		require("carbon10086.topology"),
		require("carbon10086.names"),
		require("carbon10086.settings"),
		require("carbon10086.openclash"),
		require("carbon10086.ocspeed")
end

function M.handle(sub, method)
	sub = tostring(sub or ""):gsub("/+$", "")
	local q = U.parse_query(os.getenv("QUERY_STRING") or "")

	if not check_session() then
		return json_reply(403, { error = "denied" })
	end

	local D, W, T, N, S, O, O2 = init_modules()

	if method == "POST" then
		if not check_post_header() then
			return json_reply(403, { error = "denied" })
		end
		if sub == "logo-upload" then
			local len = content_length()
			if len <= 0 or len > 262144 then
				return json_reply(200, { ok = false, error = "logo_size" })
			end
			local data = io.read(len) or ""
			local ok, res = pcall(S.set_logo_data, data)
			if not ok then
				io.stderr:write("carbon10086 logo-upload: " .. tostring(res) .. "\n")
				return json_reply(500, { error = "internal" })
			end
			return json_reply(200, res)
		end

		local body, perr = parse_json_body()
		if not body then
			if perr == "too_large" then return json_reply(413, { error = perr }) end
			return json_reply(400, { error = perr })
		end

		local handlers = {
			["language-set"] = function() return S.set_language(body.lang) end,
			["dashboard-set"] = function() return S.set_dashboard(body) end,
			["dashboard-reset"] = function() return S.set_dashboard({ action = "reset" }) end,
			["simple-menu-set"] = function() return S.set_simple_menu(body) end,
			["simple-menu-reset"] = function() return S.set_simple_menu({ action = "reset" }) end,
			["device-name-set"] = function() return N.set_device(body) end,
			["device-names-reset"] = function() return N.reset_devices() end,
			["settings-set"] = function() return S.set_settings(body) end,
			["logo-reset"] = function() return S.reset_logo() end,
			["openclash-select"] = function() return O.select(body.group, body.name) end,
			["openclash-delay"] = function() return O.delay(body.group, body.name) end,
			["openclash-service"] = function() return O.service(body.op or body.action) end,
			["openclash-advanced"] = function() return O.advanced(body) end,
			["ocspeed-run"] = function() return O2.run(body.mode) end,
			["ocspeed-auto"] = function() return O2.auto(body.enabled) end,
		}
		local handler = handlers[sub]
		if not handler then return json_reply(404, { error = "not_found" }) end
		local ok, res = pcall(handler)
		if not ok then
			io.stderr:write("carbon10086 api POST " .. sub .. ": " .. tostring(res) .. "\n")
			return json_reply(500, { error = "internal" })
		end
		if res == nil then res = J.null end
		return json_reply(200, res)
	elseif method == "GET" then
		local handlers = {
			["board"] = function() return D.board() end,
			["info"] = function() return D.info() end,
			["cpu-stat"] = function() return D.cpu_stat() end,
			["interfaces"] = function() return D.interfaces() end,
			["dev-stats"] = function() return D.dev_stats(q.dev, q.alt) end,
			["all-devices"] = function() return D.all_devices() end,
			["topology-wired"] = function() return T.wired() end,
			["topology-routes"] = function() return T.routes() end,
			["net-devices"] = function() return D.net_devices() end,
			["leases"] = function() return D.leases() end,
			["wireless"] = function() return W.wireless() end,
			["host-hints"] = function() return D.host_hints() end,
			["device-names"] = function() return N.list_devices() end,
			["stations"] = function() return W.stations(q.devs) end,
			["neighbors"] = function() return D.neighbors() end,
			["conntrack"] = function() return D.conntrack() end,
			["temperatures"] = function() return D.temperatures() end,
			["languages"] = function() return S.languages() end,
			["settings"] = function() return S.status() end,
			["logs"] = function() return require("carbon10086.logs").get(q) end,
			["openclash"] = function() return O.summary(q.fresh == "1") end,
			["ocspeed"] = function() return O2.status() end,
			["ocspeed-media"] = function() return O2.media() end,
			["ocspeed-origin"] = function() return O2.origin_geo(q.lang, q.force) end,
		}
		local handler = handlers[sub]
		if not handler then return json_reply(404, { error = "not_found" }) end
		local ok, res = pcall(handler)
		if not ok then
			io.stderr:write("carbon10086 api GET " .. sub .. ": " .. tostring(res) .. "\n")
			return json_reply(500, { error = "internal" })
		end
		if res == nil then res = J.null end
		return json_reply(200, res)
	else
		return json_reply(405, { error = "method_not_allowed" })
	end
end

return M
