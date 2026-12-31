-- Read-only system / network data providers for the Carbon dashboard API.
local M = {}

local J = require "carbon10086.json"
local U = require "carbon10086.util"
local fs = require "nixio.fs"

local STAT_FILES = {
	"rx_bytes", "rx_packets", "rx_errors", "rx_dropped", "rx_fifo_errors",
	"rx_frame_errors", "rx_compressed", "multicast",
	"tx_bytes", "tx_packets", "tx_errors", "tx_dropped", "tx_fifo_errors",
	"collisions", "tx_carrier_errors", "tx_compressed",
}

local IFACE_ARRAY_KEYS = {
	["updated"] = true,
	["ipv4-address"] = true,
	["ipv6-address"] = true,
	["ipv6-prefix"] = true,
	["ipv6-prefix-assignment"] = true,
	["route"] = true,
	["dns-server"] = true,
	["dns-search"] = true,
	["neighbors"] = true,
	["errors"] = true,
}

local IFACE_OBJECT_KEYS = {
	["inactive"] = true,
	["data"] = true,
	["local-address"] = true,
	["assigned"] = true,
}

local function read_sysfs_stats(name)
	local dir = "/sys/class/net/" .. name .. "/statistics"
	if not fs.access(dir) then return nil end
	local st, any = {}, false
	for _, f in ipairs(STAT_FILES) do
		local n = U.read_num(dir .. "/" .. f)
		if n then
			st[f] = n
			any = true
		end
	end
	if not any then return nil end
	return st
end

local norm_iface_list

local function norm_iface_obj(v)
	if type(v) ~= "table" then return v end
	local out = {}
	for k, val in pairs(v) do
		if type(val) == "table" then
			if type(k) == "string" and IFACE_ARRAY_KEYS[k] then
				out[k] = norm_iface_list(val)
			elseif type(k) == "string" and IFACE_OBJECT_KEYS[k] then
				out[k] = norm_iface_obj(val)
			else
				-- Non-empty JSON arrays are auto-detected by the encoder.
				local count, numeric = 0, true
				for kk in pairs(val) do
					if type(kk) == "number" then count = count + 1 else numeric = false end
				end
				if numeric and count > 0 and count == #val then
					out[k] = norm_iface_list(val)
				else
					out[k] = norm_iface_obj(val)
				end
			end
		else
			out[k] = val
		end
	end
	return out
end

norm_iface_list = function(list)
	local out = {}
	for i, item in ipairs(list) do
		if type(item) == "table" then
			out[i] = norm_iface_obj(item)
		else
			out[i] = item
		end
	end
	return J.arr(out)
end

local function read_meminfo(text)
	local vals = {}
	for line in tostring(text or ""):gmatch("[^\r\n]+") do
		local key, kb = line:match("^(%u+):%s+(%d+)%s+kB%s*$")
		if key and kb then
			local bytes = tonumber(kb) * 1024
			if bytes and bytes < 9007199254740992 then
				vals[key] = bytes
			end
		end
	end
	if not (vals.MemTotal and vals.MemTotal > 0) or vals.MemFree == nil then
		return nil
	end
	local memory = {
		total = vals.MemTotal,
		free = vals.MemFree,
		buffered = vals.Buffers or 0,
		cached = vals.Cached or 0,
		shared = vals.Shmem or 0,
	}
	if vals.MemAvailable ~= nil then
		memory.available = vals.MemAvailable
	end
	local res = { memory = memory }
	if vals.SwapTotal ~= nil and vals.SwapFree ~= nil then
		res.swap = { total = vals.SwapTotal, free = vals.SwapFree }
	end
	return res
end

function M.board()
	return U.ubus("system", "board")
end

function M.info()
	local info = U.ubus("system", "info") or {}
	local text = U.readfile("/proc/meminfo")
	local mem = text and read_meminfo(text) or nil
	if mem then
		for k, v in pairs(mem) do info[k] = v end
	end
	if not info.memory and info.uptime == nil then
		return nil
	end
	return info
end

function M.cpu_stat()
	return U.readfile("/proc/stat") or ""
end

function M.interfaces()
	local dump = U.ubus("network.interface", "dump")
	if not dump or type(dump.interface) ~= "table" or #dump.interface == 0 then
		return J.null
	end
	return norm_iface_list(dump.interface)
end

function M.net_devices()
	local out = {}
	for _, name in ipairs(U.list_dir("/sys/class/net")) do
		local base = "/sys/class/net/" .. name
		local flags = U.read_num(base .. "/flags") or 0
		local up = (flags % 2) == 1
		local loopback = (math.floor(flags / 8) % 2) == 1
		local stats = read_sysfs_stats(name) or {}
		out[name] = {
			name = name,
			up = up,
			flags = { up = up, loopback = loopback },
			stats = stats,
		}
	end
	if next(out) == nil then return J.null end
	return out
end

function M.dev_stats(dev, alt)
	dev = tostring(dev or "")
	if dev ~= "" and dev:match("^[A-Za-z0-9_.:@-]+$") then
		local st = U.ubus("network.device", "status", { name = dev })
		if st and type(st.statistics) == "table" and st.statistics.rx_bytes ~= nil then
			return st.statistics
		end
	end
	local mapped = M.net_devices()
	local candidates = { dev, tostring(alt or "") }
	for _, name in ipairs(candidates) do
		if name ~= "" and type(mapped) == "table" and type(mapped[name]) == "table" then
			local stats = mapped[name].stats
			if type(stats) == "table" and stats.rx_bytes ~= nil then
				return stats
			end
		end
	end
	return J.null
end

function M.all_devices()
	local devs = U.ubus("network.device", "status")
	if not devs then return J.null end
	local out = {}
	for name, d in pairs(devs) do
		if type(d) == "table" and type(name) == "string" then
			local nd = {}
			for k, v in pairs(d) do nd[k] = v end
			local sys = "/sys/class/net/" .. name

			local members = {}
			if fs.access(sys .. "/brif") then
				members = U.list_dir(sys .. "/brif")
			end
			if #members == 0 and type(d["bridge-members"]) == "table" then
				members = d["bridge-members"]
			end
			nd["bridge-members"] = J.arr(members)

			for _, key in ipairs({ "link-supported", "link-advertising", "link-partner-advertising" }) do
				local v = d[key]
				nd[key] = J.arr(type(v) == "table" and v or {})
			end

			if nd.type == "bridge" or #members > 0 then
				nd.devtype = "bridge"
			elseif fs.access(sys .. "/phy80211") then
				nd.devtype = "wlan"
			end

			local stats = read_sysfs_stats(name)
			if stats then nd.statistics = stats end

			out[name] = nd
		end
	end
	if next(out) == nil then return J.null end
	return out
end

function M.leases()
	local ok, stat = pcall(require, "luci.tools.status")
	if not ok or type(stat) ~= "table" or type(stat.dhcp_leases) ~= "function" then
		return J.null
	end
	local ok4, v4 = pcall(stat.dhcp_leases)
	local ok6, v6 = pcall(stat.dhcp6_leases)
	return {
		dhcp_leases = J.arr(ok4 and type(v4) == "table" and v4 or {}),
		dhcp6_leases = J.arr(ok6 and type(v6) == "table" and v6 or {}),
	}
end

function M.host_hints()
	local ok, sys = pcall(require, "luci.sys")
	if ok and type(sys) == "table" and type(sys.net) == "table" and type(sys.net.host_hints) == "function" then
		local ok2, hints = pcall(sys.net.host_hints)
		if ok2 and type(hints) == "table" then return hints end
	end
	return {}
end

function M.neighbors()
	return U.readfile("/proc/net/arp") or ""
end

function M.conntrack()
	local c = U.readfile("/proc/sys/net/netfilter/nf_conntrack_count")
	local m = U.readfile("/proc/sys/net/netfilter/nf_conntrack_max")
	local function clean(v)
		if not v then return J.null end
		local s = v:gsub("%s+", "")
		if s == "" then return J.null end
		return s
	end
	return J.arr({ clean(c), clean(m) })
end

local function sensor_key(name)
	local raw = tostring(name or ""):lower():gsub("[^a-z0-9]", "")
	local stripped = raw:gsub("thermal$", "")
	if stripped ~= "" then return stripped end
	return raw
end

local function is_cpu_thermal_zone(name)
	return sensor_key(name):match("^(cpu|soc|aml|cluster|big|little|core|pkg|sys|die|tsens|thermalzone)") ~= nil
end

local function is_firmware_sensor(name)
	local k = sensor_key(name)
	return k == "scpisensors" or k == "scmisensors"
end

local function natural_sort_names(names)
	table.sort(names, function(a, b)
		local na = tonumber(a:match("(%d+)$")) or 0
		local nb = tonumber(b:match("(%d+)$")) or 0
		if na == nb then return a < b end
		return na < nb
	end)
	return names
end

function M.temperatures()
	local zones = {}
	local znames = natural_sort_names(U.list_matching("/sys/class/thermal", "^thermal_zone%d+$"))
	for i = 1, math.min(#znames, 8) do
		local z = znames[i]
		local p = "/sys/class/thermal/" .. z
		local name = U.trim(U.readfile(p .. "/type") or "")
		if name == "" then name = z end
		zones[#zones + 1] = { name = name, path = p .. "/temp" }
	end

	local mons = {}
	local hnames = natural_sort_names(U.list_matching("/sys/class/hwmon", "^hwmon%d+$"))
	for i = 1, math.min(#hnames, 8) do
		local h = hnames[i]
		local base = "/sys/class/hwmon/" .. h
		local inputs = U.list_matching(base, "^temp%d+_input$")
		if #inputs > 0 then
			local name = U.trim(U.readfile(base .. "/name") or "")
			if name == "" then name = h end
			local target = ""
			local okr, lnk = pcall(fs.readlink, base .. "/device")
			if okr and type(lnk) == "string" then target = lnk end
			mons[#mons + 1] = { name = name, path = base .. "/" .. inputs[1], target = target }
		end
	end

	local has_coretemp = false
	for _, s in ipairs(mons) do
		if sensor_key(s.name) == "coretemp" then has_coretemp = true end
	end

	local kept_zones = {}
	for _, s in ipairs(zones) do
		if not (has_coretemp and sensor_key(s.name) == "x86pkgtemp") then
			kept_zones[#kept_zones + 1] = s
		end
	end

	local has_cpu_zone = false
	for _, s in ipairs(kept_zones) do
		if is_cpu_thermal_zone(s.name) then has_cpu_zone = true end
	end

	local kept_mons = {}
	for _, s in ipairs(mons) do
		local keep = true
		if #zones > 0 and tostring(s.target or ""):match("virtual/thermal") then keep = false end
		if has_coretemp and sensor_key(s.name) == "x86pkgtemp" then keep = false end
		if has_cpu_zone and is_firmware_sensor(s.name) then keep = false end
		if keep then kept_mons[#kept_mons + 1] = s end
	end

	local seen, list = {}, {}
	for _, s in ipairs(kept_zones) do
		local key = sensor_key(s.name)
		if key ~= "" and not seen[key] then
			seen[key] = true
			list[#list + 1] = s
		end
	end
	for _, s in ipairs(kept_mons) do
		local key = sensor_key(s.name)
		if key ~= "" and not seen[key] then
			seen[key] = true
			list[#list + 1] = s
		end
	end
	if #list == 0 then
		list = { { name = "", path = "/sys/class/thermal/thermal_zone0/temp" } }
	end

	local out = {}
	for _, s in ipairs(list) do
		local v = U.read_num(s.path)
		if v and v > -40000 and v < 200000 then
			out[#out + 1] = { name = s.name, value = v }
		end
	end
	return J.arr(out)
end

return M
