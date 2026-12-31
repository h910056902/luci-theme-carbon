-- Wireless status (UCI + iw + iwinfo) for the Carbon dashboard API.
local M = {}

local J = require "carbon10086.json"
local U = require "carbon10086.util"
local fs = require "nixio.fs"

local SENSITIVE = {
	"^key%d*$", "^sae", "^wpa_psk", "passphrase", "password",
	"^auth_secret", "identity", "^eap", "priv_key", "privkey", "cert",
}

local function is_sensitive(key)
	local k = tostring(key or ""):lower()
	for _, pat in ipairs(SENSITIVE) do
		if k:match(pat) then return true end
	end
	return false
end

local function copy_config(s)
	local out = {}
	for k, v in pairs(s) do
		if type(k) == "string" and k:sub(1, 1) ~= "." and not is_sensitive(k) then
			local tv = type(v)
			if tv == "string" or tv == "number" or tv == "boolean" then
				out[k] = v
			end
		end
	end
	return out
end

local function valid_ifname(name)
	return type(name) == "string" and name:match("^[A-Za-z0-9_.-]+$") ~= nil
end

local function parse_iw(ifname)
	if not valid_ifname(ifname) then return nil end
	local out = U.exec("iw dev " .. ifname .. " info 2>/dev/null")
	if type(out) ~= "string" or out == "" then return nil end
	local info = { ifname = ifname }
	local ch, freq = out:match("channel%s+(%d+)%s+%((%d+)%s*MHz%)")
	if ch then
		info.channel = tonumber(ch)
		info.frequency = tonumber(freq)
	end
	local width = out:match("width:%s*(%d+)%s*MHz")
	if width then info.width = tonumber(width) end
	local ssid = out:match("\n%s*ssid%s+([^\r\n]+)")
	if ssid then info.ssid = U.trim(ssid) end
	local typ = out:match("\n%s*type%s+([^\r\n]+)")
	if typ then info.mode = U.trim(typ) end
	local addr = out:match("\n%s*addr%s+([0-9a-fA-F:]+)")
	if addr then info.macaddr = addr:lower() end
	if not info.channel and not info.mode then return nil end
	return info
end

local function operstate(ifname)
	if not valid_ifname(ifname) then return nil end
	local s = U.readfile("/sys/class/net/" .. ifname .. "/operstate")
	if not s then return nil end
	return U.trim(s)
end

function M.wireless()
	local ok, uci_mod = pcall(require, "luci.model.uci")
	if not ok or type(uci_mod) ~= "table" then return {} end
	local okc, cur = pcall(uci_mod.cursor)
	if not okc or not cur then return {} end

	local radios, ifaces = {}, {}
	pcall(function()
		cur:foreach("wireless", "wifi-device", function(s)
			if type(s) == "table" and type(s[".name"]) == "string" then
				radios[#radios + 1] = { name = s[".name"], cfg = s }
			end
		end)
	end)
	pcall(function()
		cur:foreach("wireless", "wifi-iface", function(s)
			if type(s) == "table" and type(s[".name"]) == "string" then
				ifaces[#ifaces + 1] = { name = s[".name"], cfg = s }
			end
		end)
	end)

	if #radios == 0 then return {} end

	local out = {}
	for _, r in ipairs(radios) do
		local rname = r.name
		local cfg = copy_config(r.cfg)
		local disabled = (r.cfg.disabled == "1" or r.cfg.disabled == true)
		local iflist, radio_up, radio_iw, radio_iw_up = {}, false, nil, false

		for _, i in ipairs(ifaces) do
			if tostring(i.cfg.device or "") == rname then
				local ifname = i.cfg.ifname
				if type(ifname) ~= "string" then ifname = "" end
				local icfg = copy_config(i.cfg)
				local live = ifname ~= "" and parse_iw(ifname) or nil
				local state = operstate(ifname)
				if state == "up" then radio_up = true end
				if live then
					if (state == "up" and not radio_iw_up) or not radio_iw then
						radio_iw = live
						radio_iw_up = (state == "up")
					end
				end
				iflist[#iflist + 1] = {
					ifname = ifname,
					config = icfg,
					iwinfo = live or J.null,
				}
			end
		end

		out[rname] = {
			up = radio_up and not disabled,
			disabled = disabled,
			config = cfg,
			iwinfo = radio_iw or J.null,
			interfaces = J.arr(iflist),
		}
	end
	return out
end

function M.stations(devs_csv)
	local devs = {}
	for d in tostring(devs_csv or ""):gmatch("[^,]+") do
		d = U.trim(d)
		if valid_ifname(d) then devs[#devs + 1] = d end
	end
	if #devs == 0 then return J.arr({}) end

	local ok, iw = pcall(require, "iwinfo")
	if not ok or type(iw) ~= "table" then return J.null end

	local out, ok_any = {}, false
	for _, dev in ipairs(devs) do
		local ok_type, typ = pcall(iw.type, dev)
		local mod = ok_type and typ and iw[typ] or nil
		local list = nil
		if type(mod) == "table" and type(mod.assoclist) == "function" then
			local ok_a, res = pcall(mod.assoclist, dev)
			if ok_a and type(res) == "table" then
				list = res
				ok_any = true
			end
		end
		if list then
			for mac, st in pairs(list) do
				if type(mac) == "string" and type(st) == "table" then
					local item = {}
					for k, v in pairs(st) do
						local tv = type(v)
						if tv == "number" or tv == "string" or tv == "boolean" then
							item[k] = v
						end
					end
					item.mac = mac:lower()
					item.ifname = dev
					out[#out + 1] = item
				end
			end
		end
	end
	if not ok_any then return J.null end
	table.sort(out, function(a, b)
		if a.ifname == b.ifname then return a.mac < b.mac end
		return a.ifname < b.ifname
	end)
	return J.arr(out)
end

return M
