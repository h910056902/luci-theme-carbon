-- Device names / types persistence, ported from luci.carbon_names.
local M = {}

local J = require "carbon10086.json"
local U = require "carbon10086.util"
local fs = require "nixio.fs"

local CONFIG = "carbon"
local CONFIG_FILE = "/etc/config/carbon"
local CONFIG_OVERRIDE = "/var/run/uci/carbon"
local MAX_DEVICES = 256
local NAME_MAX = 48
local NAME_MAX_UNITS = 192
local NAME_MAX_BYTES = 384
local WRITE_TRIES = 3

local TYPES = {
	phone = true, tablet = true, pc = true, tv = true, speaker = true,
	game = true, printer = true, camera = true, nas = true, iot = true,
}

local function new_cursor()
	local ok, m = pcall(require, "luci.model.uci")
	if not ok or type(m) ~= "table" then return nil end
	local okc, cur = pcall(m.cursor)
	if not okc then return nil end
	return cur
end

local function is_null(v)
	return v == nil or type(v) == "userdata"
end

local function norm_mac(v)
	if type(v) ~= "string" then return nil end
	local h = U.trim(v):lower()
	local mac
	if h:match("^[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]$") then
		mac = h
	elseif h:match("^[0-9a-f][0-9a-f]-[0-9a-f][0-9a-f]-[0-9a-f][0-9a-f]-[0-9a-f][0-9a-f]-[0-9a-f][0-9a-f]-[0-9a-f][0-9a-f]$") then
		mac = h:gsub("-", ":")
	elseif h:match("^[0-9a-f][0-9a-f][0-9a-f][0-9a-f]%.[0-9a-f][0-9a-f][0-9a-f][0-9a-f]%.[0-9a-f][0-9a-f][0-9a-f][0-9a-f]$")
		or h:match("^[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]$") then
		h = h:gsub("%.", "")
		mac = h:sub(1, 2) .. ":" .. h:sub(3, 4) .. ":" .. h:sub(5, 6) .. ":" ..
			h:sub(7, 8) .. ":" .. h:sub(9, 10) .. ":" .. h:sub(11, 12)
	end
	if not mac or mac == "00:00:00:00:00:00" or mac == "ff:ff:ff:ff:ff:ff" then
		return nil
	end
	local first = tonumber(mac:sub(1, 2), 16) or 0
	if first % 2 == 1 then return nil end
	return mac
end

local function is_forbidden_cp(cp)
	return cp <= 0x1f
		or (cp >= 0x7f and cp <= 0x9f)
		or cp == 0xad
		or cp == 0x61c
		or (cp >= 0x200b and cp <= 0x200f)
		or (cp >= 0x202a and cp <= 0x202e)
		or (cp >= 0x2060 and cp <= 0x206f)
		or cp == 0xfeff
end

local function is_space_cp(cp)
	return cp == 0x20
		or cp == 0xa0
		or cp == 0x1680
		or (cp >= 0x2000 and cp <= 0x200a)
		or cp == 0x202f
		or cp == 0x205f
		or cp == 0x3000
end

-- Strict RFC 3629 UTF-8 decoder -> { { cp, offset0, len }, ... } or nil
local function decode_utf8(s)
	local n = #s
	local i = 0
	local out = {}
	while i < n do
		local b0 = s:byte(i + 1)
		local cp, step
		if b0 < 0x80 then
			cp, step = b0, 1
		elseif b0 >= 0xc2 and b0 <= 0xdf then
			if i + 1 >= n then return nil end
			local b1 = s:byte(i + 2)
			if b1 < 0x80 or b1 >= 0xc0 then return nil end
			cp = ((b0 - 0xc0) * 0x40) + (b1 - 0x80)
			step = 2
		elseif b0 >= 0xe0 and b0 <= 0xef then
			if i + 2 >= n then return nil end
			local b1 = s:byte(i + 2)
			local b2 = s:byte(i + 3)
			if b1 < 0x80 or b1 >= 0xc0 or b2 < 0x80 or b2 >= 0xc0 then return nil end
			if (b0 == 0xe0 and b1 < 0xa0) or (b0 == 0xed and b1 >= 0xa0) then return nil end
			cp = ((b0 - 0xe0) * 0x1000) + ((b1 - 0x80) * 0x40) + (b2 - 0x80)
			step = 3
		elseif b0 >= 0xf0 and b0 <= 0xf4 then
			if i + 3 >= n then return nil end
			local b1 = s:byte(i + 2)
			local b2 = s:byte(i + 3)
			local b3 = s:byte(i + 4)
			if b1 < 0x80 or b1 >= 0xc0 or b2 < 0x80 or b2 >= 0xc0 or b3 < 0x80 or b3 >= 0xc0 then
				return nil
			end
			if (b0 == 0xf0 and b1 < 0x90) or (b0 == 0xf4 and b1 >= 0x90) then return nil end
			cp = ((b0 - 0xf0) * 0x40000) + ((b1 - 0x80) * 0x1000) +
				((b2 - 0x80) * 0x40) + (b3 - 0x80)
			step = 4
		else
			return nil
		end
		out[#out + 1] = { cp, i, step }
		i = i + step
	end
	return out
end

function M.validate_name(raw)
	if is_null(raw) then return { ok = true, value = "" } end
	if type(raw) ~= "string" then return { ok = false, error = "invalid_name" } end
	if #raw > NAME_MAX_BYTES then return { ok = false, error = "name_too_long" } end
	local cps = decode_utf8(raw)
	if cps == nil then return { ok = false, error = "invalid_name" } end
	local units = 0
	for _, c in ipairs(cps) do
		if is_forbidden_cp(c[1]) then return { ok = false, error = "invalid_name" } end
		units = units + ((c[1] > 0xffff) and 2 or 1)
		if units > NAME_MAX_UNITS then return { ok = false, error = "name_too_long" } end
	end
	local out, count, pending = {}, 0, false
	for _, c in ipairs(cps) do
		if is_space_cp(c[1]) then
			pending = true
		else
			if pending and count > 0 then
				out[#out + 1] = " "
				count = count + 1
			end
			pending = false
			out[#out + 1] = raw:sub(c[2] + 1, c[2] + c[3])
			count = count + 1
			if count > NAME_MAX then return { ok = false, error = "name_too_long" } end
		end
	end
	return { ok = true, value = table.concat(out) }
end

function M.validate_type(raw)
	if is_null(raw) then return { ok = true, value = "" } end
	if type(raw) ~= "string" then return { ok = false, error = "invalid_type" } end
	if raw == "" or raw == "auto" then return { ok = true, value = "" } end
	if not TYPES[raw] then return { ok = false, error = "invalid_type" } end
	return { ok = true, value = raw }
end

local function build_entry(name, dtype)
	if name == "" and dtype == "" then return nil end
	local e = {}
	if name ~= "" then e.name = name end
	if dtype ~= "" then e.type = dtype end
	return e
end

local function section_id(mac)
	return "dev_" .. mac:gsub(":", "")
end

function M.list_devices()
	local devices, count = {}, 0
	if not fs.access(CONFIG_FILE) then
		return { devices = devices, count = count, max = MAX_DEVICES }
	end
	local cur = new_cursor()
	if not cur then return { devices = devices, count = count, max = MAX_DEVICES } end
	if not cur:load(CONFIG) then
		return { devices = devices, count = count, max = MAX_DEVICES }
	end
	pcall(function()
		cur:foreach(CONFIG, "device", function(s)
			if type(s) ~= "table" then return end
			local mac = norm_mac(s.mac)
			if not mac or devices[mac] then return end
			local vn = (s.name ~= nil) and M.validate_name(s.name) or { ok = true, value = "" }
			local vt = (s.type ~= nil) and M.validate_type(s.type) or { ok = true, value = "" }
			local name = vn.ok and vn.value or ""
			local dtype = vt.ok and vt.value or ""
			local entry = build_entry(name, dtype)
			if not entry then return end
			if count >= MAX_DEVICES then return false end
			devices[mac] = entry
			count = count + 1
		end)
	end)
	return { devices = devices, count = count, max = MAX_DEVICES }
end

local function write_config(once, create, missing_reply)
	if fs.access(CONFIG_OVERRIDE) then
		return { ok = false, error = "state" }
	end
	for _ = 1, WRITE_TRIES do
		if not fs.access(CONFIG_FILE) then
			if not create then return missing_reply end
			local w = fs.writefile(CONFIG_FILE, "")
			if w == nil then return { ok = false, error = "state" } end
		end
		local r = once()
		if r ~= nil then return r end
	end
	return { ok = false, error = "state" }
end

local function store_device(mac, name, dtype)
	local text = U.readfile(CONFIG_FILE)
	if type(text) ~= "string" then return { ok = false, error = "state" } end
	local cur = new_cursor()
	if not cur or not cur:load(CONFIG) then return { ok = false, error = "state" } end

	local id = section_id(mac)
	local mine, taken, total = {}, false, 0
	local ok_iter = pcall(function()
		cur:foreach(CONFIG, nil, function(s)
			if type(s) ~= "table" then return end
			local sname = s[".name"]
			if sname == id and (s[".type"] ~= "device" or norm_mac(s.mac) ~= mac) then
				taken = true
			end
			if s[".type"] ~= "device" then return end
			total = total + 1
			if norm_mac(s.mac) == mac then mine[#mine + 1] = s end
		end)
	end)
	if not ok_iter then return { ok = false, error = "state" } end

	local sid = mine[1] and mine[1][".name"] or nil
	local ok, op, new_count = true, nil, total

	if name == "" and dtype == "" then
		if not sid then
			return { ok = true, op = "none", mac = mac, entry = J.null, count = total }
		end
		for _, s in ipairs(mine) do
			local d = cur:delete(CONFIG, s[".name"])
			if not d then ok = false end
		end
		op = "delete"
		new_count = total - #mine
	else
		if sid then
			local cur_name = (type(mine[1].name) == "string") and mine[1].name or ""
			local cur_type = (type(mine[1].type) == "string") and mine[1].type or ""
			if #mine == 1 and mine[1].mac == mac and cur_name == name and cur_type == dtype then
				return { ok = true, op = "none", mac = mac, entry = build_entry(name, dtype), count = total }
			end
			for i = 2, #mine do
				local d = cur:delete(CONFIG, mine[i][".name"])
				if not d then ok = false end
			end
			new_count = total - (#mine - 1)
			op = "set"
		else
			if total >= MAX_DEVICES then
				return { ok = false, error = "too_many" }
			end
			if taken then
				return { ok = false, error = "state" }
			end
			sid = id
			local st = cur:set(CONFIG, sid, "device")
			if not st then ok = false end
			new_count = total + 1
			op = "add"
		end

		if ok then
			local r = cur:set(CONFIG, sid, "mac", mac)
			if not r then ok = false end
		end
		if ok then
			if name ~= "" then
				if not cur:set(CONFIG, sid, "name", name) then ok = false end
			elseif mine[1] and mine[1].name ~= nil then
				if not cur:delete(CONFIG, sid, "name") then ok = false end
			end
		end
		if ok then
			if dtype ~= "" then
				if not cur:set(CONFIG, sid, "type", dtype) then ok = false end
			elseif mine[1] and mine[1].type ~= nil then
				if not cur:delete(CONFIG, sid, "type") then ok = false end
			end
		end
	end

	if not ok then return { ok = false, error = "state" } end
	if U.readfile(CONFIG_FILE) ~= text then return nil end
	if not cur:commit(CONFIG) then return { ok = false, error = "state" } end
	return {
		ok = true,
		op = op,
		mac = mac,
		entry = build_entry(name, dtype) or J.null,
		count = new_count,
	}
end

function M.set_device(args)
	args = type(args) == "table" and args or {}
	local mac = norm_mac(args.mac)
	if not mac then return { ok = false, error = "invalid_mac" } end
	local vn = M.validate_name(args.name)
	if not vn.ok then return { ok = false, error = vn.error } end
	local vt = M.validate_type(args.type)
	if not vt.ok then return { ok = false, error = vt.error } end
	local create = (vn.value ~= "" or vt.value ~= "")
	return write_config(function()
		return store_device(mac, vn.value, vt.value)
	end, create, { ok = true, op = "none", mac = mac, entry = J.null, count = 0 })
end

function M.reset_devices()
	return write_config(function()
		local text = U.readfile(CONFIG_FILE)
		if type(text) ~= "string" then return { ok = false, error = "state" } end
		local cur = new_cursor()
		if not cur or not cur:load(CONFIG) then return { ok = false, error = "state" } end
		local sids = {}
		local ok_iter = pcall(function()
			cur:foreach(CONFIG, "device", function(s)
				if type(s) == "table" and type(s[".name"]) == "string" then
					sids[#sids + 1] = s[".name"]
				end
			end)
		end)
		if not ok_iter then return { ok = false, error = "state" } end
		if #sids == 0 then return { ok = true, count = 0 } end
		local ok = true
		for _, sid in ipairs(sids) do
			local d = cur:delete(CONFIG, sid)
			if not d then ok = false end
		end
		if not ok then return { ok = false, error = "state" } end
		if U.readfile(CONFIG_FILE) ~= text then return nil end
		if not cur:commit(CONFIG) then return { ok = false, error = "state" } end
		return { ok = true, count = 0 }
	end, false, { ok = true, count = 0 })
end

return M
