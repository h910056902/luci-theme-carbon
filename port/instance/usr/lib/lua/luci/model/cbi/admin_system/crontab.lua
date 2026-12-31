-- Carbon 10086: private Scheduled Tasks model (localized copy, same save logic).
local fs = require "nixio.fs"
local cronfile = "/etc/crontabs/root"

local i18n = require "luci.i18n"
local zh = tostring((i18n.context and i18n.context.lang) or ""):match("^zh") ~= nil

local desc, tip
if zh then
	desc = "自定义系统 Crontab 中的计划任务。"
	tip = '<div class="cb-cron-tip">' ..
		'<div class="cb-cron-tip-row"><strong>时间格式</strong><code>分 时 日 月 周 命令</code></div>' ..
		'<div class="cb-cron-tip-row"><strong>常用示例</strong><span><code>*/5 * * * *</code> 每 5 分钟执行一次，<code>0 4 * * 1</code> 每周一 04:00 执行。</span></div>' ..
		'<div class="cb-cron-tip-row"><strong>提示</strong><span>如果此前 crontab 文件为空，保存后需要重启 cron 服务（<code>/etc/init.d/cron restart</code>）。</span></div>' ..
		'</div>'
else
	desc = "This is the system crontab in which scheduled tasks can be defined."
	tip = '<div class="cb-cron-tip">' ..
		'<div class="cb-cron-tip-row"><strong>Format</strong><code>min hour day month weekday command</code></div>' ..
		'<div class="cb-cron-tip-row"><strong>Examples</strong><span><code>*/5 * * * *</code> every 5 minutes, <code>0 4 * * 1</code> every Monday at 04:00.</span></div>' ..
		'<div class="cb-cron-tip-row"><strong>Note</strong><span>if the crontab file was empty before editing, restart the cron service after saving (<code>/etc/init.d/cron restart</code>).</span></div>' ..
		'</div>'
end

f = SimpleForm("crontab", translate("Scheduled Tasks"), desc .. tip)

t = f:field(TextValue, "crons")
t.rmempty = true
t.rows = 12
t.wrap = "off"
function t.cfgvalue()
	return fs.readfile(cronfile) or ""
end

function f.handle(self, state, data)
	if state == FORM_VALID then
		if data.crons then
			fs.writefile(cronfile, data.crons:gsub("\r\n", "\n"))
			luci.sys.call("/usr/bin/crontab %q" % cronfile)
		else
			fs.writefile(cronfile, "")
		end
	end
	return true
end

return f
