-- Log reader for the private Carbon 10086 instance.
-- This firmware runs rsyslog/logservice and has no logread; read the real
-- /var/log files (with rotation fallback) and dmesg directly instead.
local M = {}

local J = require "carbon10086.json"
local U = require "carbon10086.util"
local fs = require "nixio.fs"

local SOURCES = {
	messages = {
		label = "System Log",
		path = "/var/log/messages",
		rotated = "/var/log/messages.1",
		kind = "syslog",
	},
	secure = {
		label = "Authentication Log",
		path = "/var/log/secure",
		kind = "syslog",
	},
	cron = {
		label = "Scheduled Tasks",
		path = "/var/log/cron",
		kind = "syslog",
	},
	kernel = {
		label = "Kernel Log",
		kind = "dmesg",
	},
}

local function sh_quote(s)
	return "'" .. tostring(s or ""):gsub("'", "'\\''") .. "'"
end

local function split_lines(text)
	local out = {}
	if type(text) ~= "string" or text == "" then return out end
	if text:sub(-1) == "\n" then text = text:sub(1, -2) end
	for line in (text .. "\n"):gmatch("(.-)\n") do
		line = line:gsub("\r$", "")
		out[#out + 1] = line
	end
	return out
end

local function tail_cmd(cmd, limit)
	local out = U.exec(cmd .. " 2>/dev/null")
	return split_lines(out)
end

local function tail_file(path, limit)
	if not path or limit <= 0 then return {} end
	local cmd = "tail -n " .. tostring(math.floor(limit)) .. " " .. sh_quote(path)
	return tail_cmd(cmd, limit)
end

local function count_lines(path)
	local out = U.exec("wc -l < " .. sh_quote(path) .. " 2>/dev/null")
	return tonumber((tostring(out or ""):match("(%d+)"))) or 0
end

local function stat_file(path)
	local ok, st = pcall(fs.stat, path)
	if ok and type(st) == "table" then
		return tonumber(st.size), tonumber(st.mtime)
	end
	return nil, nil
end

local function clamp(n, lo, hi)
	n = tonumber(n) or lo
	if n < lo then return lo end
	if n > hi then return hi end
	return math.floor(n)
end

function M.get(q)
	q = q or {}
	local src = tostring(q.src or "messages")
	local cfg = SOURCES[src]
	if not cfg then
		src = "messages"
		cfg = SOURCES[src]
	end

	local limit = clamp(q.lines, 100, 2000)
	local res = {
		ok = true,
		source = src,
		label = cfg.label,
		kind = cfg.kind or "syslog",
		limit = limit,
		available = false,
		lines = J.arr({}),
		total = 0,
		returned = 0,
		truncated = false,
		path = cfg.path or "dmesg",
		size = nil,
		mtime = nil,
		rotated = false,
	}

	if cfg.kind == "dmesg" then
		local lines = tail_cmd("dmesg | tail -n " .. tostring(limit), limit)
		local total = #lines
		if #lines >= limit then
			local cnt = tail_cmd("dmesg | wc -l", 0)
			total = tonumber((cnt[1] or ""):match("(%d+)")) or #lines
		end
		res.lines = J.arr(lines)
		res.returned = #lines
		res.total = total
		res.truncated = total > #lines
		res.available = (#lines > 0) or (total > 0)
		return res
	end

	local path = cfg.path
	local exists = fs.access(path)
	local size, mtime = stat_file(path)
	res.size = size
	res.mtime = mtime

	if not exists then
		-- Still report rotated file if the current one is missing.
		if cfg.rotated and fs.access(cfg.rotated) then
			res.rotated = true
			local rsize, rmtime = stat_file(cfg.rotated)
			res.size = rsize
			res.mtime = rmtime
			local lines = tail_file(cfg.rotated, limit)
			local total = count_lines(cfg.rotated)
			res.lines = J.arr(lines)
			res.returned = #lines
			res.total = total
			res.truncated = total > #lines
			res.available = #lines > 0
		end
		return res
	end

	local cur_lines = tail_file(path, limit)
	local cur_count = count_lines(path)
	local lines = cur_lines

	if cfg.rotated and #cur_lines < limit and fs.access(cfg.rotated) then
		local need = limit - #cur_lines
		local prev = tail_file(cfg.rotated, need)
		if #prev > 0 then
			lines = {}
			for i = 1, #prev do lines[#lines + 1] = prev[i] end
			for i = 1, #cur_lines do lines[#lines + 1] = cur_lines[i] end
			res.rotated = true
		end
	end

	local total = cur_count
	if res.rotated then
		total = total + count_lines(cfg.rotated)
	end

	res.lines = J.arr(lines)
	res.returned = #lines
	res.total = total
	res.truncated = total > #lines
	res.available = (#lines > 0) or (total > 0)
	return res
end

return M
