/* Region dictionary for the Carbon 10086 OpenClash Earth node picker.
   Coordinates are approximate country/region centroids (degrees, WGS84).
   The matcher tries the longest alias first, so "印度尼西亚" wins over "印度". */
(function () {
	'use strict';
	var RAW = [
		['HK', '香港', 'Hong Kong', 22.35, 114.2, ['中国香港', 'HongKong', 'HK']],
		['MO', '澳门', 'Macau', 22.2, 113.55, ['中国澳门', 'Macao', 'MO']],
		['TW', '台湾', 'Taiwan', 23.7, 121.0, ['中国台湾', '台北', 'Taipei', 'TW']],
		['CN', '中国', 'China', 35.9, 104.2, ['中国大陆', '回国', '国内', 'CN']],
		['JP', '日本', 'Japan', 36.2, 138.2, ['东京', '大阪', 'Tokyo', 'Osaka', 'JP']],
		['KR', '韩国', 'South Korea', 36.5, 127.8, ['南韩', '首尔', 'Korea', 'Seoul', 'KR']],
		['KP', '朝鲜', 'North Korea', 40.0, 127.0, ['KP']],
		['SG', '新加坡', 'Singapore', 1.35, 103.82, ['狮城', '坡县', 'Singapore', 'SG']],
		['MY', '马来西亚', 'Malaysia', 3.8, 102.0, ['大马', '马来', 'Malaysia', 'MY']],
		['TH', '泰国', 'Thailand', 15.0, 101.0, ['曼谷', 'Bangkok', 'TH']],
		['VN', '越南', 'Vietnam', 16.0, 106.3, ['胡志明', 'Vietnam', 'VN']],
		['PH', '菲律宾', 'Philippines', 12.9, 122.9, ['马尼拉', 'Philippines', 'PH']],
		['ID', '印度尼西亚', 'Indonesia', -1.0, 117.0, ['印尼', '雅加达', 'Indonesia', 'ID']],
		['KH', '柬埔寨', 'Cambodia', 12.6, 104.9, ['Cambodia', 'KH']],
		['LA', '老挝', 'Laos', 18.2, 103.8, ['Laos', 'LA']],
		['MM', '缅甸', 'Myanmar', 21.0, 96.0, ['Burma', 'Myanmar', 'MM']],
		['BN', '文莱', 'Brunei', 4.6, 114.7, ['Brunei', 'BN']],
		['IN', '印度', 'India', 22.0, 79.0, ['孟买', '新德里', 'India', 'IN']],
		['PK', '巴基斯坦', 'Pakistan', 30.0, 69.5, ['Pakistan', 'PK']],
		['BD', '孟加拉国', 'Bangladesh', 23.7, 90.3, ['孟加拉', 'Bangladesh', 'BD']],
		['LK', '斯里兰卡', 'Sri Lanka', 7.9, 80.7, ['SriLanka', 'LK']],
		['NP', '尼泊尔', 'Nepal', 28.4, 84.0, ['Nepal', 'NP']],
		['MN', '蒙古', 'Mongolia', 46.5, 103.0, ['Mongolia', 'MN']],
		['KZ', '哈萨克斯坦', 'Kazakhstan', 48.0, 67.0, ['Kazakhstan', 'KZ']],
		['AE', '阿联酋', 'United Arab Emirates', 24.0, 54.0, ['迪拜', 'UAE', 'Emirates', '阿拉伯联合酋长国', 'AE']],
		['SA', '沙特阿拉伯', 'Saudi Arabia', 24.0, 45.0, ['沙特', 'Saudi', 'SA']],
		['QA', '卡塔尔', 'Qatar', 25.3, 51.2, ['Qatar', 'QA']],
		['KW', '科威特', 'Kuwait', 29.3, 47.5, ['Kuwait', 'KW']],
		['IL', '以色列', 'Israel', 31.5, 35.0, ['Israel', 'IL']],
		['TR', '土耳其', 'Turkey', 39.0, 35.2, ['Türkiye', 'Turkiye', 'Istanbul', 'TR']],
		['IR', '伊朗', 'Iran', 32.0, 53.5, ['Iran', 'IR']],
		['IQ', '伊拉克', 'Iraq', 33.0, 44.0, ['Iraq', 'IQ']],
		['GE', '格鲁吉亚', 'Georgia', 42.0, 43.5, ['Georgia', 'GE']],
		['AM', '亚美尼亚', 'Armenia', 40.1, 45.0, ['Armenia', 'AM']],
		['AZ', '阿塞拜疆', 'Azerbaijan', 40.3, 47.9, ['Azerbaijan', 'AZ']],
		['CY', '塞浦路斯', 'Cyprus', 35.1, 33.1, ['Cyprus', 'CY']],
		['LB', '黎巴嫩', 'Lebanon', 33.9, 35.5, ['Lebanon', 'LB']],
		['JO', '约旦', 'Jordan', 31.0, 36.0, ['Jordan', 'JO']],
		['OM', '阿曼', 'Oman', 21.0, 57.0, ['Oman', 'OM']],
		['BH', '巴林', 'Bahrain', 26.0, 50.5, ['Bahrain', 'BH']],
		['US', '美国', 'United States', 39.8, -98.5, ['USA', '美利坚', '洛杉矶', '圣何塞', '硅谷', '纽约', '西雅图', '芝加哥', '达拉斯', '凤凰城', 'LosAngeles', 'SanJose', 'NewYork', 'Seattle', 'US']],
		['CA', '加拿大', 'Canada', 56.1, -106.3, ['多伦多', '温哥华', 'Toronto', 'Vancouver', 'CA']],
		['MX', '墨西哥', 'Mexico', 23.6, -102.5, ['Mexico', 'MX']],
		['BR', '巴西', 'Brazil', -10.8, -51.9, ['圣保罗', 'Brazil', 'BR']],
		['AR', '阿根廷', 'Argentina', -38.4, -63.6, ['Argentina', 'AR']],
		['CL', '智利', 'Chile', -35.7, -71.5, ['Chile', 'CL']],
		['CO', '哥伦比亚', 'Colombia', 4.1, -73.1, ['Colombia', 'CO']],
		['PE', '秘鲁', 'Peru', -9.2, -75.0, ['Peru', 'PE']],
		['VE', '委内瑞拉', 'Venezuela', 8.0, -66.0, ['Venezuela', 'VE']],
		['EC', '厄瓜多尔', 'Ecuador', -1.8, -78.2, ['Ecuador', 'EC']],
		['UY', '乌拉圭', 'Uruguay', -32.5, -55.8, ['Uruguay', 'UY']],
		['PY', '巴拉圭', 'Paraguay', -23.3, -58.4, ['Paraguay', 'PY']],
		['BO', '玻利维亚', 'Bolivia', -16.3, -64.7, ['Bolivia', 'BO']],
		['PA', '巴拿马', 'Panama', 8.5, -80.0, ['Panama', 'PA']],
		['CR', '哥斯达黎加', 'Costa Rica', 10.0, -84.0, ['CostaRica', 'CR']],
		['CU', '古巴', 'Cuba', 21.5, -79.5, ['Cuba', 'CU']],
		['DO', '多米尼加', 'Dominican Republic', 18.7, -70.2, ['多米尼加共和国', 'Dominican', 'DO']],
		['PR', '波多黎各', 'Puerto Rico', 18.2, -66.4, ['PuertoRico', 'PR']],
		['GB', '英国', 'United Kingdom', 54.5, -2.5, ['UK', 'England', '伦敦', 'London', '曼彻斯特', 'Manchester', 'GB']],
		['IE', '爱尔兰', 'Ireland', 53.2, -8.0, ['Ireland', 'IE']],
		['FR', '法国', 'France', 46.6, 2.4, ['巴黎', 'Paris', '马赛', 'Marseille', 'FR']],
		['DE', '德国', 'Germany', 51.1, 10.4, ['法兰克福', '柏林', 'Frankfurt', 'Berlin', 'DE']],
		['NL', '荷兰', 'Netherlands', 52.2, 5.6, ['阿姆斯特丹', 'Amsterdam', 'Holland', 'NL']],
		['BE', '比利时', 'Belgium', 50.6, 4.6, ['Belgium', 'BE']],
		['LU', '卢森堡', 'Luxembourg', 49.8, 6.1, ['Luxembourg', 'LU']],
		['CH', '瑞士', 'Switzerland', 46.8, 8.2, ['苏黎世', 'Zurich', 'Switzerland', 'CH']],
		['AT', '奥地利', 'Austria', 47.5, 14.5, ['维也纳', 'Vienna', 'Austria', 'AT']],
		['IT', '意大利', 'Italy', 42.8, 12.5, ['米兰', '罗马', 'Milan', 'Rome', 'Italy', 'IT']],
		['ES', '西班牙', 'Spain', 40.2, -3.7, ['马德里', '巴塞罗那', 'Madrid', 'Spain', 'ES']],
		['PT', '葡萄牙', 'Portugal', 39.6, -8.0, ['里斯本', 'Lisbon', 'Portugal', 'PT']],
		['GR', '希腊', 'Greece', 39.0, 22.0, ['Greece', 'GR']],
		['SE', '瑞典', 'Sweden', 61.0, 15.5, ['斯德哥尔摩', 'Stockholm', 'Sweden', 'SE']],
		['NO', '挪威', 'Norway', 61.5, 9.5, ['Norway', 'NO']],
		['FI', '芬兰', 'Finland', 64.0, 26.0, ['赫尔辛基', 'Helsinki', 'Finland', 'FI']],
		['DK', '丹麦', 'Denmark', 56.0, 9.5, ['哥本哈根', 'Copenhagen', 'Denmark', 'DK']],
		['IS', '冰岛', 'Iceland', 64.9, -18.6, ['Iceland', 'IS']],
		['PL', '波兰', 'Poland', 52.1, 19.1, ['华沙', 'Warsaw', 'Poland', 'PL']],
		['CZ', '捷克', 'Czechia', 49.8, 15.5, ['捷克共和国', 'Czech Republic', 'Czech', 'CZ']],
		['SK', '斯洛伐克', 'Slovakia', 48.7, 19.7, ['Slovakia', 'SK']],
		['HU', '匈牙利', 'Hungary', 47.2, 19.5, ['布达佩斯', 'Budapest', 'Hungary', 'HU']],
		['RO', '罗马尼亚', 'Romania', 46.0, 25.0, ['布加勒斯特', 'Bucharest', 'Romania', 'RO']],
		['BG', '保加利亚', 'Bulgaria', 42.7, 25.5, ['Bulgaria', 'BG']],
		['RS', '塞尔维亚', 'Serbia', 44.0, 20.9, ['Serbia', 'RS']],
		['HR', '克罗地亚', 'Croatia', 45.1, 15.2, ['Croatia', 'HR']],
		['SI', '斯洛文尼亚', 'Slovenia', 46.1, 14.8, ['Slovenia', 'SI']],
		['BA', '波黑', 'Bosnia and Herzegovina', 43.9, 18.4, ['波斯尼亚', 'Bosnia', 'BA']],
		['ME', '黑山', 'Montenegro', 42.7, 19.3, ['Montenegro', 'ME']],
		['MK', '北马其顿', 'North Macedonia', 41.6, 21.7, ['马其顿', 'Macedonia', 'MK']],
		['AL', '阿尔巴尼亚', 'Albania', 41.0, 20.0, ['Albania', 'AL']],
		['MD', '摩尔多瓦', 'Moldova', 47.0, 28.5, ['Moldova', 'MD']],
		['UA', '乌克兰', 'Ukraine', 49.0, 31.2, ['基辅', 'Kyiv', 'Ukraine', 'UA']],
		['BY', '白俄罗斯', 'Belarus', 53.5, 28.0, ['Belarus', 'BY']],
		['LT', '立陶宛', 'Lithuania', 55.3, 24.0, ['Lithuania', 'LT']],
		['LV', '拉脱维亚', 'Latvia', 57.0, 24.6, ['Latvia', 'LV']],
		['EE', '爱沙尼亚', 'Estonia', 58.7, 25.0, ['Estonia', 'EE']],
		['MT', '马耳他', 'Malta', 35.9, 14.4, ['Malta', 'MT']],
		['RU', '俄罗斯', 'Russia', 61.5, 94.0, ['俄国', '莫斯科', '圣彼得堡', 'Moscow', 'Russia', 'RU']],
		['AU', '澳大利亚', 'Australia', -25.5, 134.5, ['澳洲', '悉尼', '墨尔本', 'Sydney', 'Australia', 'AU']],
		['NZ', '新西兰', 'New Zealand', -41.5, 172.5, ['纽西兰', 'NewZealand', 'NZ']],
		['FJ', '斐济', 'Fiji', -17.8, 178.0, ['Fiji', 'FJ']],
		['PG', '巴布亚新几内亚', 'Papua New Guinea', -6.0, 144.0, ['PapuaNewGuinea', 'PG']],
		['GU', '关岛', 'Guam', 13.4, 144.8, ['Guam', 'GU']],
		['MP', '塞班', 'Northern Mariana Islands', 15.2, 145.7, ['北马里亚纳', 'Saipan', 'MP']],
		['EG', '埃及', 'Egypt', 27.0, 30.0, ['Egypt', 'EG']],
		['MA', '摩洛哥', 'Morocco', 31.8, -7.0, ['Morocco', 'MA']],
		['DZ', '阿尔及利亚', 'Algeria', 28.0, 2.6, ['Algeria', 'DZ']],
		['TN', '突尼斯', 'Tunisia', 34.0, 9.5, ['Tunisia', 'TN']],
		['NG', '尼日利亚', 'Nigeria', 9.1, 8.1, ['Nigeria', 'NG']],
		['GH', '加纳', 'Ghana', 7.9, -1.0, ['Ghana', 'GH']],
		['KE', '肯尼亚', 'Kenya', 0.0, 38.0, ['Kenya', 'KE']],
		['ET', '埃塞俄比亚', 'Ethiopia', 8.6, 39.0, ['Ethiopia', 'ET']],
		['TZ', '坦桑尼亚', 'Tanzania', -6.4, 35.0, ['Tanzania', 'TZ']],
		['UG', '乌干达', 'Uganda', 1.4, 32.3, ['Uganda', 'UG']],
		['ZW', '津巴布韦', 'Zimbabwe', -19.0, 29.8, ['Zimbabwe', 'ZW']],
		['ZM', '赞比亚', 'Zambia', -14.0, 28.0, ['Zambia', 'ZM']],
		['MZ', '莫桑比克', 'Mozambique', -17.5, 35.5, ['Mozambique', 'MZ']],
		['AO', '安哥拉', 'Angola', -12.5, 17.5, ['Angola', 'AO']],
		['CM', '喀麦隆', 'Cameroon', 5.7, 12.5, ['Cameroon', 'CM']],
		['SN', '塞内加尔', 'Senegal', 14.5, -14.5, ['Senegal', 'SN']],
		['CI', '科特迪瓦', 'Ivory Coast', 7.5, -5.5, ['象牙海岸', 'IvoryCoast', 'CI']],
		['MG', '马达加斯加', 'Madagascar', -19.0, 47.0, ['Madagascar', 'MG']],
		['MU', '毛里求斯', 'Mauritius', -20.3, 57.6, ['Mauritius', 'MU']],
		['RE', '留尼汪', 'Reunion', -21.1, 55.5, ['Reunion', 'RE']],
		['SC', '塞舌尔', 'Seychelles', -4.6, 55.5, ['Seychelles', 'SC']],
		['LY', '利比亚', 'Libya', 27.0, 17.0, ['Libya', 'LY']],
		['SD', '苏丹', 'Sudan', 15.0, 30.0, ['Sudan', 'SD']],
		['AF', '阿富汗', 'Afghanistan', 33.9, 67.7, ['Afghanistan', 'AF']],
		['UZ', '乌兹别克斯坦', 'Uzbekistan', 41.4, 64.6, ['Uzbekistan', 'UZ']],
		['KG', '吉尔吉斯斯坦', 'Kyrgyzstan', 41.2, 74.8, ['Kyrgyzstan', 'KG']],
		['TJ', '塔吉克斯坦', 'Tajikistan', 38.9, 71.3, ['Tajikistan', 'TJ']],
		['TM', '土库曼斯坦', 'Turkmenistan', 39.0, 59.6, ['Turkmenistan', 'TM']],
		['MV', '马尔代夫', 'Maldives', 3.2, 73.2, ['Maldives', 'MV']],
		['BT', '不丹', 'Bhutan', 27.5, 90.4, ['Bhutan', 'BT']]
	];

	function norm(s) {
		return String(s || '').replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, '');
	}

	var REGIONS = [];
	var ALIASES = [];
	RAW.forEach(function (r) {
		var reg = { id: r[0], zh: r[1], en: r[2], lat: r[3], lon: r[4], aliases: [] };
		var list = [r[0], r[1], r[2]].concat(r[5] || []);
		var seen = {};
		list.forEach(function (a) {
			var raw = String(a || '').trim();
			if (!raw) return;
			[raw, raw.replace(/\s+/g, '')].forEach(function (v) {
				var n = norm(v);
				if (!n || seen[n.toLowerCase()]) return;
				seen[n.toLowerCase()] = true;
				reg.aliases.push(n);
				ALIASES.push({ reg: reg, alias: n, ascii: /^[A-Za-z0-9]+$/.test(n) });
			});
		});
		REGIONS.push(reg);
	});
	ALIASES.sort(function (a, b) { return b.alias.length - a.alias.length; });

	window.OCE_REGIONS = REGIONS;
	window.OCE_ALIASES = ALIASES;
	window.OCE_REGION_NORM = norm;
})();
