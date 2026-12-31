-- Minimal JSON encoder with explicit array / object / null markers.
-- The JSON libraries shipped on the router turn every empty table into an
-- object, which breaks LuCI arrays such as route = [] or bridge-members = [].
local M = {}

local array_mt = { __json_array = true }
local object_mt = { __json_object = true }
local null_value = { __json_null = true }

M.array_mt = array_mt
M.object_mt = object_mt
M.null = null_value

function M.arr(t)
	t = t or {}
	if getmetatable(t) == nil then
		setmetatable(t, array_mt)
	end
	return t
end

function M.obj(t)
	t = t or {}
	if getmetatable(t) == nil then
		setmetatable(t, object_mt)
	end
	return t
end

local function is_array(t)
	local mt = getmetatable(t)
	if mt == array_mt then return true end
	if mt == object_mt then return false end
	if mt ~= nil then return false end
	local n = 0
	for k in pairs(t) do
		if type(k) ~= "number" or k < 1 or k ~= math.floor(k) then
			return false
		end
		n = n + 1
	end
	if n == 0 then return false end
	return n == #t
end

local ESCAPES = {
	['"'] = '\\"',
	['\\'] = '\\\\',
	['\b'] = '\\b',
	['\f'] = '\\f',
	['\n'] = '\\n',
	['\r'] = '\\r',
	['\t'] = '\\t',
}

local function escape_string(s)
	s = tostring(s)
	s = s:gsub('[%z\1-\31\\"]', function(c)
		local e = ESCAPES[c]
		if e then return e end
		return string.format("\\u%04x", string.byte(c))
	end)
	return '"' .. s .. '"'
end

local function encode_number(n)
	if n ~= n or n == math.huge or n == -math.huge then
		return "null"
	end
	if n == math.floor(n) and math.abs(n) < 1e15 then
		return string.format("%.0f", n)
	end
	return string.format("%.14g", n)
end

local function encode_value(v, seen, depth)
	if v == null_value then return "null" end
	local tv = type(v)
	if tv == "nil" then return "null" end
	if tv == "boolean" then return v and "true" or "false" end
	if tv == "number" then return encode_number(v) end
	if tv == "string" then return escape_string(v) end
	if tv ~= "table" then return "null" end
	if depth > 40 then return "null" end
	if seen[v] then return "null" end
	seen[v] = true
	local out
	if is_array(v) then
		local parts = {}
		for i = 1, #v do
			parts[i] = encode_value(v[i], seen, depth + 1)
		end
		out = "[" .. table.concat(parts, ",") .. "]"
	else
		local keys = {}
		for k in pairs(v) do
			local tk = type(k)
			if tk == "string" or tk == "number" then
				keys[#keys + 1] = k
			end
		end
		table.sort(keys, function(a, b) return tostring(a) < tostring(b) end)
		local parts = {}
		for _, k in ipairs(keys) do
			local val = v[k]
			local tvv = type(val)
			if val ~= nil and tvv ~= "function" and tvv ~= "userdata" and tvv ~= "thread" then
				parts[#parts + 1] = escape_string(tostring(k)) .. ":" .. encode_value(val, seen, depth + 1)
			end
		end
		out = "{" .. table.concat(parts, ",") .. "}"
	end
	seen[v] = nil
	return out
end

function M.encode(v)
	return encode_value(v, {}, 0)
end

function M.decode(s)
	if type(s) ~= "string" or #s == 0 then return {} end
	local ok, jsonc = pcall(require, "luci.jsonc")
	if ok and type(jsonc) == "table" and type(jsonc.parse) == "function" then
		local ok2, obj = pcall(jsonc.parse, s)
		if ok2 and type(obj) == "table" then return obj end
	end
	local okc, cjson = pcall(require, "cjson")
	if okc and type(cjson) == "table" and type(cjson.decode) == "function" then
		local ok3, obj = pcall(cjson.decode, s)
		if ok3 and type(obj) == "table" then return obj end
	end
	return nil
end

return M
