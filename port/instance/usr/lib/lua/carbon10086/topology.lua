-- Read-only topology helpers: bridge FDB + kernel default routes.
local M = {}

local J = require "carbon10086.json"
local U = require "carbon10086.util"

local MAX_HOSTS = 512
local MAX_PER_PORT = 128

local function norm_mac(v)
	if type(v) ~= "string" then return nil end
	local h = v:lower()
	if not h:match("^[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]$") then return nil end
	if h == "00:00:00:00:00:00" then return nil end
	return h
end

local function is_multicast(mac)
	local b = tonumber(mac:sub(1, 2), 16) or 0
	return (b % 2) == 1
end

local function netdev(v)
	if type(v) ~= "string" or v == "." or v == ".." then return nil end
	if #v < 1 or #v > 15 then return nil end
	if not v:match("^[A-Za-z0-9_.-]+$") then return nil end
	return v
end

local function read_cmd(cmd)
	local p = io.popen(cmd, "r")
	if not p then return nil, false end
	local out = p:read("*a") or ""
	local ok, _, code = p:close()
	local success = (ok == true) or (code == 0)
	return out, success
end

function M.wired()
	local out, ok = read_cmd("bridge fdb show 2>/dev/null")
	if not ok or type(out) ~= "string" or out == "" then
		return { hosts = J.arr({}), crowded = true }
	end

	local hosts, per_port, seen = {}, {}, {}
	for line in out:gmatch("[^\r\n]+") do
		local tok = U.split_ws(line)
		local mac = tok[1] and norm_mac(tok[1]) or nil
		if mac and not is_multicast(mac) and tok[2] == "dev" then
			local port = netdev(tok[3])
			local bridge, vlan, skip = nil, nil, false
			for i = 4, #tok do
				local t = tok[i]
				if t == "permanent" or t == "self" then
					skip = true
					break
				elseif t == "master" then
					bridge = netdev(tok[i + 1])
				elseif t == "vlan" then
					local n = tonumber(tok[i + 1])
					if n and n > 0 and n < 4095 then vlan = n end
				end
			end
			if not skip and port and bridge then
				local key = mac .. "|" .. port .. "|" .. bridge
				if not seen[key] then
					seen[key] = true
					local cnt = (per_port[port] or 0) + 1
					if cnt <= MAX_PER_PORT and #hosts < MAX_HOSTS then
						per_port[port] = cnt
						hosts[#hosts + 1] = {
							mac = mac,
							port = port,
							bridge = bridge,
							vlan = vlan or J.null,
							seen = J.null,
						}
					end
				end
			end
		end
	end
	return { hosts = J.arr(hosts), crowded = false }
end

function M.routes()
	local routes, seen, any_ok = {}, {}, false
	for _, spec in ipairs({ { family = 4, cmd = "ip -4 route show table main default 2>/dev/null" },
	                        { family = 6, cmd = "ip -6 route show table main default 2>/dev/null" } }) do
		local out, ok = read_cmd(spec.cmd)
		if ok then
			any_ok = true
			for line in tostring(out or ""):gmatch("[^\r\n]+") do
				local l = U.trim(line)
				if l:match("^default%s") or l == "default" or l:match("^default$") then
					local dev = l:match("dev%s+([%w_.-]+)")
					local metric = tonumber(l:match("metric%s+(%d+)")) or 0
					if dev and netdev(dev) then
						local key = spec.family .. "|" .. dev .. "|" .. metric
						if not seen[key] then
							seen[key] = true
							routes[#routes + 1] = { family = spec.family, dev = dev, metric = metric }
						end
					end
				end
			end
		end
	end
	if not any_ok then
		return { routes = J.null }
	end
	return { routes = J.arr(routes) }
end

return M
