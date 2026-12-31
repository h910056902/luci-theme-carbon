-- Shared helpers for the private Carbon 10086 LuCI instance.
local M = {}

local fs = require "nixio.fs"

function M.trim(s)
	return (tostring(s or ""):gsub("^%s+", ""):gsub("%s+$", ""))
end

function M.instance_root()
	local ok, config = pcall(require, "luci.config")
	if ok and type(config) == "table" and type(config.main) == "table" and type(config.main.carbon10086_root) == "string" then
		return config.main.carbon10086_root
	end
	local sf = os.getenv("SCRIPT_FILENAME") or ""
	return sf:match("^(.*)/www/cgi%-bin/luci$") or ""
end

function M.readfile(path)
	local f = io.open(path, "rb")
	if not f then return nil end
	local s = f:read("*a")
	f:close()
	return s
end

function M.writefile(path, data)
	local f = io.open(path, "wb")
	if not f then return false end
	local ok = f:write(data)
	f:close()
	return ok ~= nil
end

function M.read_num(path)
	local s = M.readfile(path)
	if not s then return nil end
	return tonumber((s:gsub("%s+", "")))
end

function M.list_dir(path)
	local out = {}
	local ok, iter = pcall(fs.dir, path)
	if ok and iter then
		for name in iter do
			out[#out + 1] = name
		end
	end
	return out
end

function M.list_matching(path, pattern)
	local out = {}
	for _, name in ipairs(M.list_dir(path)) do
		if name:match(pattern) then out[#out + 1] = name end
	end
	table.sort(out)
	return out
end

function M.ubus(obj, method, args)
	local ok, util = pcall(require, "luci.util")
	if not ok or type(util) ~= "table" then return nil end
	local ok2, res = pcall(util.ubus, obj, method, args)
	if ok2 and type(res) == "table" then return res end
	return nil
end

function M.exec(cmd)
	local p = io.popen(cmd, "r")
	if not p then return nil end
	local out = p:read("*a")
	p:close()
	return out
end

function M.split_ws(s)
	local out = {}
	for tok in tostring(s or ""):gmatch("%S+") do
		out[#out + 1] = tok
	end
	return out
end

function M.join(arr, sep)
	return table.concat(arr or {}, sep or " ")
end

function M.has_token(list, tok)
	for _, v in ipairs(list) do
		if v == tok then return true end
	end
	return false
end

function M.urldecode(s)
	s = tostring(s or ""):gsub("+", " ")
	return (s:gsub("%%(%x%x)", function(h)
		return string.char(tonumber(h, 16))
	end))
end

function M.parse_query(qs)
	local out = {}
	for part in tostring(qs or ""):gmatch("[^&]+") do
		local k, v = part:match("^([^=]*)=?(.*)$")
		if k and k ~= "" then
			out[M.urldecode(k)] = M.urldecode(v or "")
		end
	end
	return out
end

return M
