var config = require('../../config');
var localStore = require('../../utils/local-store');
var storageMode = require('../../utils/storage-mode');

function pad(value) {
  return value < 10 ? '0' + value : String(value);
}

function todayString() {
  var now = new Date();
  return (
    now.getFullYear() +
    '-' +
    pad(now.getMonth() + 1) +
    '-' +
    pad(now.getDate())
  );
}

function currentTimeString() {
  var now = new Date();
  return pad(now.getHours()) + ':' + pad(now.getMinutes());
}

function currentTimeLabel() {
  var now = new Date();
  return pad(now.getHours()) + ':' + pad(now.getMinutes());
}

function costKey() {
  return 'cost-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
}

function itemKey(prefix) {
  return prefix + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
}

var PLACE_OPTIONS = [
  { name: '重庆', code: 'CKG', region: '中国', keywords: '重庆 江北 ckg chongqing' },
  { name: '香港', code: 'HKG', region: '中国香港', keywords: '香港 赤鱲角 hkg hongkong' },
  { name: '上海浦东', code: 'PVG', region: '中国', keywords: '上海 浦东 pvg shanghai' },
  { name: '上海虹桥', code: 'SHA', region: '中国', keywords: '上海 虹桥 sha shanghai' },
  { name: '北京首都', code: 'PEK', region: '中国', keywords: '北京 首都 pek beijing' },
  { name: '北京大兴', code: 'PKX', region: '中国', keywords: '北京 大兴 pkx beijing' },
  { name: '广州', code: 'CAN', region: '中国', keywords: '广州 白云 can guangzhou' },
  { name: '深圳', code: 'SZX', region: '中国', keywords: '深圳 宝安 szx shenzhen' },
  { name: '成都天府', code: 'TFU', region: '中国', keywords: '成都 天府 tfu chengdu' },
  { name: '成都双流', code: 'CTU', region: '中国', keywords: '成都 双流 ctu chengdu' },
  { name: '杭州', code: 'HGH', region: '中国', keywords: '杭州 萧山 hgh hangzhou' },
  { name: '南京', code: 'NKG', region: '中国', keywords: '南京 禄口 nkg nanjing' },
  { name: '武汉', code: 'WUH', region: '中国', keywords: '武汉 天河 wuh wuhan' },
  { name: '西安', code: 'XIY', region: '中国', keywords: '西安 咸阳 xiy xian' },
  { name: '三亚', code: 'SYX', region: '中国', keywords: '三亚 凤凰 syx sanya' },
  { name: '马尼拉', code: 'MNL', region: '菲律宾', keywords: '马尼拉 尼诺阿基诺 菲律宾 mnl manila' },
  { name: '宿务', code: 'CEB', region: '菲律宾', keywords: '宿务 麦克坦 菲律宾 ceb cebu' },
  { name: '帕劳科罗尔', code: 'ROR', region: '帕劳', keywords: '帕劳 科罗尔 ror palau' },
  { name: '马累', code: 'MLE', region: '马尔代夫', keywords: '马尔代夫 马累 维拉纳 mle maldives male' },
  { name: '甘岛', code: 'GAN', region: '马尔代夫', keywords: '马尔代夫 甘岛 gan maldives' },
  { name: '东京成田', code: 'NRT', region: '日本', keywords: '东京 成田 日本 nrt tokyo' },
  { name: '东京羽田', code: 'HND', region: '日本', keywords: '东京 羽田 日本 hnd tokyo' },
  { name: '大阪关西', code: 'KIX', region: '日本', keywords: '大阪 关西 日本 kix osaka' },
  { name: '冲绳那霸', code: 'OKA', region: '日本', keywords: '冲绳 那霸 日本 oka okinawa' },
  { name: '石垣', code: 'ISG', region: '日本', keywords: '石垣 日本 isg ishigaki' },
  { name: '普吉', code: 'HKT', region: '泰国', keywords: '普吉 泰国 hkt phuket' },
  { name: '曼谷素万那普', code: 'BKK', region: '泰国', keywords: '曼谷 素万那普 泰国 bkk bangkok' },
  { name: '清迈', code: 'CNX', region: '泰国', keywords: '清迈 泰国 cnx chiangmai' },
  { name: '新加坡樟宜', code: 'SIN', region: '新加坡', keywords: '新加坡 樟宜 樟宜机场 singapore changi sin' },
  { name: '巴厘岛登巴萨', code: 'DPS', region: '印度尼西亚', keywords: '巴厘岛 登巴萨 印尼 dps bali' },
  { name: '仙本那斗湖', code: 'TWU', region: '马来西亚', keywords: '仙本那 斗湖 马来西亚 twu semporna' },
  { name: '美娜多', code: 'MDC', region: '印度尼西亚', keywords: '美娜多 印尼 mdc manado' },
  { name: '科莫多', code: 'LBJ', region: '印度尼西亚', keywords: '科莫多 印尼 lbj komodo' },
  { name: '赫尔格达', code: 'HRG', region: '埃及', keywords: '红海 赫尔格达 埃及 hrg hurghada' },
  { name: '开罗', code: 'CAI', region: '埃及', keywords: '开罗 埃及 cai cairo' },

  // 中国主要机场
  { name: '海口', code: 'HAK', region: '中国', keywords: '海口 美兰 hak haikou' },
  { name: '昆明', code: 'KMG', region: '中国', keywords: '昆明 长水 kmg kunming' },
  { name: '厦门', code: 'XMN', region: '中国', keywords: '厦门 高崎 xmn xiamen' },
  { name: '福州', code: 'FOC', region: '中国', keywords: '福州 长乐 foc fuzhou' },
  { name: '青岛', code: 'TAO', region: '中国', keywords: '青岛 胶东 tao qingdao' },
  { name: '长沙', code: 'CSX', region: '中国', keywords: '长沙 黄花 csx changsha' },
  { name: '郑州', code: 'CGO', region: '中国', keywords: '郑州 新郑 cgo zhengzhou' },
  { name: '南宁', code: 'NNG', region: '中国', keywords: '南宁 吴圩 nng nanning' },
  { name: '桂林', code: 'KWL', region: '中国', keywords: '桂林 两江 kwl guilin' },
  { name: '乌鲁木齐', code: 'URC', region: '中国', keywords: '乌鲁木齐 地窝堡 urc urumqi' },
  { name: '合肥', code: 'HFE', region: '中国', keywords: '合肥 新桥 hfe hefei' },
  { name: '宁波', code: 'NGB', region: '中国', keywords: '宁波 栎社 ngb ningbo' },
  { name: '温州', code: 'WNZ', region: '中国', keywords: '温州 龙湾 wnz wenzhou' },
  { name: '珠海', code: 'ZUH', region: '中国', keywords: '珠海 金湾 zuh zhuhai' },
  { name: '揭阳潮汕', code: 'SWA', region: '中国', keywords: '揭阳 潮汕 汕头 swa jieyang shantou' },
  { name: '澳门', code: 'MFM', region: '中国澳门', keywords: '澳门 澳门国际 mfm macau' },
  { name: '台北桃园', code: 'TPE', region: '中国台湾', keywords: '台北 桃园 台湾 tpe taipei' },
  { name: '高雄', code: 'KHH', region: '中国台湾', keywords: '高雄 台湾 khh kaohsiung' },
  { name: '花莲', code: 'HUN', region: '中国台湾', keywords: '花莲 台湾 hun hualien' },

  // 菲律宾
  { name: '克拉克', code: 'CRK', region: '菲律宾', keywords: '克拉克 菲律宾 crk clark' },
  { name: '长滩岛卡提克兰', code: 'MPH', region: '菲律宾', keywords: '长滩岛 卡提克兰 菲律宾 mph boracay caticalan' },
  { name: '长滩岛卡利博', code: 'KLO', region: '菲律宾', keywords: '长滩岛 卡利博 菲律宾 klo boracay kalibo' },
  { name: '公主港', code: 'PPS', region: '菲律宾', keywords: '巴拉望 公主港 菲律宾 pps puerto princesa' },
  { name: '爱妮岛', code: 'ENI', region: '菲律宾', keywords: '巴拉望 爱妮岛 菲律宾 eni elnido' },
  { name: '布桑加科隆', code: 'USU', region: '菲律宾', keywords: '巴拉望 科隆 布桑加 菲律宾 usu busuanga coron' },
  { name: '达沃', code: 'DVO', region: '菲律宾', keywords: '达沃 菲律宾 dvo davao' },
  { name: '薄荷岛塔比拉兰', code: 'TAG', region: '菲律宾', keywords: '薄荷岛 塔比拉兰 菲律宾 tag bohol tagbilaran' },
  { name: '杜马格特', code: 'DGT', region: '菲律宾', keywords: '杜马格特 菲律宾 dgt dumaguete' },
  { name: '锡亚高', code: 'IAO', region: '菲律宾', keywords: '锡亚高 菲律宾 iao siargao' },
  { name: '伊洛伊洛', code: 'ILO', region: '菲律宾', keywords: '伊洛伊洛 菲律宾 ilo iloilo' },
  { name: '巴科洛德', code: 'BCD', region: '菲律宾', keywords: '巴科洛德 菲律宾 bcd bacolod' },

  // 马来西亚 / 新加坡 / 文莱
  { name: '吉隆坡', code: 'KUL', region: '马来西亚', keywords: '吉隆坡 马来西亚 kul kualalumpur' },
  { name: '亚庇', code: 'BKI', region: '马来西亚', keywords: '亚庇 哥打京那巴鲁 沙巴 马来西亚 bki kotakinabalu sabah' },
  { name: '槟城', code: 'PEN', region: '马来西亚', keywords: '槟城 马来西亚 pen penang' },
  { name: '兰卡威', code: 'LGK', region: '马来西亚', keywords: '兰卡威 马来西亚 lgk langkawi' },
  { name: '古晋', code: 'KCH', region: '马来西亚', keywords: '古晋 砂拉越 马来西亚 kch kuching' },
  { name: '美里', code: 'MYY', region: '马来西亚', keywords: '美里 砂拉越 马来西亚 myy miri' },
  { name: '新加坡实里达', code: 'XSP', region: '新加坡', keywords: '新加坡 实里达 xsp seletar singapore' },
  { name: '斯里巴加湾', code: 'BWN', region: '文莱', keywords: '文莱 斯里巴加湾 bwn brunei' },

  // 印度尼西亚
  { name: '雅加达', code: 'CGK', region: '印度尼西亚', keywords: '雅加达 印尼 cgk jakarta' },
  { name: '泗水', code: 'SUB', region: '印度尼西亚', keywords: '泗水 印尼 sub surabaya' },
  { name: '龙目岛', code: 'LOP', region: '印度尼西亚', keywords: '龙目岛 印尼 lop lombok' },
  { name: '望加锡', code: 'UPG', region: '印度尼西亚', keywords: '望加锡 印尼 upg makassar' },
  { name: '安汶', code: 'AMQ', region: '印度尼西亚', keywords: '安汶 印尼 amq ambon' },
  { name: '索龙', code: 'SOQ', region: '印度尼西亚', keywords: '索龙 四王群岛 印尼 soq sorong rajaampat' },
  { name: '比亚克', code: 'BIK', region: '印度尼西亚', keywords: '比亚克 印尼 bik biak' },
  { name: '蒂米卡', code: 'TIM', region: '印度尼西亚', keywords: '蒂米卡 印尼 tim timika' },
  { name: '查亚普拉', code: 'DJJ', region: '印度尼西亚', keywords: '查亚普拉 印尼 djj jayapura' },
  { name: '日惹', code: 'YIA', region: '印度尼西亚', keywords: '日惹 印尼 yia yogyakarta' },
  { name: '棉兰', code: 'KNO', region: '印度尼西亚', keywords: '棉兰 印尼 kno medan' },
  { name: '巴厘巴板', code: 'BPN', region: '印度尼西亚', keywords: '巴厘巴板 印尼 bpn balikpapan' },

  // 泰国 / 越南 / 柬埔寨 / 老挝 / 缅甸
  { name: '曼谷廊曼', code: 'DMK', region: '泰国', keywords: '曼谷 廊曼 泰国 dmk bangkok donmuang' },
  { name: '清莱', code: 'CEI', region: '泰国', keywords: '清莱 泰国 cei chiangrai' },
  { name: '甲米', code: 'KBV', region: '泰国', keywords: '甲米 泰国 kbv krabi' },
  { name: '苏梅岛', code: 'USM', region: '泰国', keywords: '苏梅岛 泰国 usm kohsamui samui' },
  { name: '素叻他尼', code: 'URT', region: '泰国', keywords: '素叻他尼 泰国 urt suratthani' },
  { name: '合艾', code: 'HDY', region: '泰国', keywords: '合艾 丽贝岛 泰国 hdy hatyai lipe' },
  { name: '河内', code: 'HAN', region: '越南', keywords: '河内 越南 han hanoi' },
  { name: '胡志明市', code: 'SGN', region: '越南', keywords: '胡志明 西贡 越南 sgn ho chi minh saigon' },
  { name: '岘港', code: 'DAD', region: '越南', keywords: '岘港 越南 dad danang' },
  { name: '芽庄', code: 'CXR', region: '越南', keywords: '芽庄 越南 cxr nhatrang' },
  { name: '富国岛', code: 'PQC', region: '越南', keywords: '富国岛 越南 pqc phuquoc' },
  { name: '顺化', code: 'HUI', region: '越南', keywords: '顺化 越南 hui hue' },
  { name: '金边', code: 'PNH', region: '柬埔寨', keywords: '金边 柬埔寨 pnh phnompenh' },
  { name: '暹粒', code: 'REP', region: '柬埔寨', keywords: '暹粒 吴哥 柬埔寨 rep siemreap' },
  { name: '西哈努克', code: 'KOS', region: '柬埔寨', keywords: '西哈努克 柬埔寨 kos sihanoukville' },
  { name: '万象', code: 'VTE', region: '老挝', keywords: '万象 老挝 vte vientiane' },
  { name: '琅勃拉邦', code: 'LPQ', region: '老挝', keywords: '琅勃拉邦 老挝 lpq luangprabang' },
  { name: '仰光', code: 'RGN', region: '缅甸', keywords: '仰光 缅甸 rgn yangon' },
  { name: '曼德勒', code: 'MDL', region: '缅甸', keywords: '曼德勒 缅甸 mdl mandalay' },
  { name: '丹老', code: 'MGZ', region: '缅甸', keywords: '丹老 墨吉 缅甸 mgz myeik mergui' },
  { name: '帝力', code: 'DIL', region: '东帝汶', keywords: '帝力 东帝汶 dil dili timorleste' },

  // 马尔代夫
  { name: '哈霓玛阿都', code: 'HAQ', region: '马尔代夫', keywords: '马尔代夫 哈霓玛阿都 haq hanimaadhoo' },
  { name: '卡德胡', code: 'KDO', region: '马尔代夫', keywords: '马尔代夫 卡德胡 kdo kadhdhoo' },
  { name: '福阿穆拉', code: 'FVM', region: '马尔代夫', keywords: '马尔代夫 福阿穆拉 fvm fuvahmulah' },
  { name: '马法鲁', code: 'NMF', region: '马尔代夫', keywords: '马尔代夫 马法鲁 nmf maafaru' },
  { name: '达拉万杜', code: 'DRV', region: '马尔代夫', keywords: '马尔代夫 达拉万杜 drv dharavandhoo' },
  { name: '提马拉富希', code: 'TMF', region: '马尔代夫', keywords: '马尔代夫 提马拉富希 tmf thimarafushi' },
  { name: '霍拉富希', code: 'HRF', region: '马尔代夫', keywords: '马尔代夫 霍拉富希 hrf hoarafushi' },
  { name: '库鲁杜富希', code: 'HDK', region: '马尔代夫', keywords: '马尔代夫 库鲁杜富希 hdk kulhudhuffushi' },

  // 密克罗尼西亚
  { name: '关岛', code: 'GUM', region: '关岛', keywords: '关岛 gum guam' },
  { name: '塞班', code: 'SPN', region: '北马里亚纳', keywords: '塞班 北马里亚纳 spn saipan' },
  { name: '楚克', code: 'TKK', region: '密克罗尼西亚', keywords: '楚克 特鲁克 密克罗尼西亚 tkk chuuk truk' },
  { name: '波纳佩', code: 'PNI', region: '密克罗尼西亚', keywords: '波纳佩 密克罗尼西亚 pni pohnpei' },
  { name: '雅浦', code: 'YAP', region: '密克罗尼西亚', keywords: '雅浦 密克罗尼西亚 yap' },

  // 日本 / 韩国
  { name: '宫古岛', code: 'MYJ', region: '日本', keywords: '宫古岛 日本 myj miyako' },
  { name: '与那国岛', code: 'OGN', region: '日本', keywords: '与那国 日本 ogn yonaguni' },
  { name: '与论岛', code: 'RNJ', region: '日本', keywords: '与论 日本 rnj yoron' },
  { name: '德之岛', code: 'TKN', region: '日本', keywords: '德之岛 日本 tkn tokunoshima' },
  { name: '奄美大岛', code: 'ASJ', region: '日本', keywords: '奄美 日本 asj amami' },
  { name: '屋久岛', code: 'KUM', region: '日本', keywords: '屋久岛 日本 kum yakushima' },
  { name: '札幌新千岁', code: 'CTS', region: '日本', keywords: '札幌 新千岁 北海道 日本 cts sapporo' },
  { name: '福冈', code: 'FUK', region: '日本', keywords: '福冈 日本 fuk fukuoka' },
  { name: '名古屋中部', code: 'NGO', region: '日本', keywords: '名古屋 中部 日本 ngo nagoya' },
  { name: '广岛', code: 'HIJ', region: '日本', keywords: '广岛 日本 hij hiroshima' },
  { name: '鹿儿岛', code: 'KOJ', region: '日本', keywords: '鹿儿岛 日本 koj kagoshima' },
  { name: '高松', code: 'TAK', region: '日本', keywords: '高松 香川 日本 tak takamatsu' },
  { name: '首尔仁川', code: 'ICN', region: '韩国', keywords: '首尔 仁川 韩国 icn seoul incheon' },
  { name: '首尔金浦', code: 'GMP', region: '韩国', keywords: '首尔 金浦 韩国 gmp seoul gimpo' },
  { name: '釜山', code: 'PUS', region: '韩国', keywords: '釜山 韩国 pus busan' },
  { name: '济州', code: 'CJU', region: '韩国', keywords: '济州 韩国 cju jeju' },
  { name: '大邱', code: 'TAE', region: '韩国', keywords: '大邱 韩国 tae daegu' },

  // 埃及 / 中东
  { name: '沙姆沙伊赫', code: 'SSH', region: '埃及', keywords: '沙姆沙伊赫 红海 埃及 ssh sharm' },
  { name: '马萨阿拉姆', code: 'RMF', region: '埃及', keywords: '马萨阿拉姆 红海 埃及 rmf marsaalam' },
  { name: '卢克索', code: 'LXR', region: '埃及', keywords: '卢克索 埃及 lxr luxor' },
  { name: '阿斯旺', code: 'ASW', region: '埃及', keywords: '阿斯旺 埃及 asw aswan' },
  { name: '塔巴', code: 'TCP', region: '埃及', keywords: '塔巴 埃及 tcp taba' },
  { name: '迪拜', code: 'DXB', region: '阿联酋', keywords: '迪拜 阿联酋 dxb dubai' },
  { name: '阿布扎比', code: 'AUH', region: '阿联酋', keywords: '阿布扎比 阿联酋 auh abudhabi' },
  { name: '多哈', code: 'DOH', region: '卡塔尔', keywords: '多哈 卡塔尔 doh doha' },
  { name: '伊斯坦布尔', code: 'IST', region: '土耳其', keywords: '伊斯坦布尔 土耳其 ist istanbul' },
  { name: '安曼', code: 'AMM', region: '约旦', keywords: '安曼 约旦 amm amman' },
  { name: '特拉维夫', code: 'TLV', region: '以色列', keywords: '特拉维夫 以色列 tlv telaviv' },

  // 印度洋 / 非洲
  { name: '科伦坡', code: 'CMB', region: '斯里兰卡', keywords: '科伦坡 斯里兰卡 cmb colombo' },
  { name: '塞舌尔', code: 'SEZ', region: '塞舌尔', keywords: '塞舌尔 马埃 sez seychelles' },
  { name: '毛里求斯', code: 'MRU', region: '毛里求斯', keywords: '毛里求斯 mru mauritius' },
  { name: '留尼汪', code: 'RUN', region: '留尼汪', keywords: '留尼汪 run reunion' },
  { name: '塔那那利佛', code: 'TNR', region: '马达加斯加', keywords: '马达加斯加 塔那那利佛 tnr antananarivo' },

  // 澳大利亚 / 新西兰 / 太平洋
  { name: '悉尼', code: 'SYD', region: '澳大利亚', keywords: '悉尼 澳大利亚 syd sydney' },
  { name: '墨尔本', code: 'MEL', region: '澳大利亚', keywords: '墨尔本 澳大利亚 mel melbourne' },
  { name: '布里斯班', code: 'BNE', region: '澳大利亚', keywords: '布里斯班 澳大利亚 bne brisbane' },
  { name: '凯恩斯', code: 'CNS', region: '澳大利亚', keywords: '凯恩斯 大堡礁 澳大利亚 cns cairns' },
  { name: '达尔文', code: 'DRW', region: '澳大利亚', keywords: '达尔文 澳大利亚 drw darwin' },
  { name: '珀斯', code: 'PER', region: '澳大利亚', keywords: '珀斯 澳大利亚 per perth' },
  { name: '阿德莱德', code: 'ADL', region: '澳大利亚', keywords: '阿德莱德 澳大利亚 adl adelaide' },
  { name: '霍巴特', code: 'HBA', region: '澳大利亚', keywords: '霍巴特 塔斯马尼亚 澳大利亚 hba hobart' },
  { name: '奥克兰', code: 'AKL', region: '新西兰', keywords: '奥克兰 新西兰 akl auckland' },
  { name: '基督城', code: 'CHC', region: '新西兰', keywords: '基督城 新西兰 chc christchurch' },
  { name: '皇后镇', code: 'ZQN', region: '新西兰', keywords: '皇后镇 新西兰 zqn queenstown' },
  { name: '惠灵顿', code: 'WLG', region: '新西兰', keywords: '惠灵顿 新西兰 wlg wellington' },
  { name: '但尼丁', code: 'DUD', region: '新西兰', keywords: '但尼丁 新西兰 dud dunedin' },
  { name: '楠迪', code: 'NAN', region: '斐济', keywords: '楠迪 斐济 nan nadi' },
  { name: '苏瓦', code: 'SUV', region: '斐济', keywords: '苏瓦 斐济 suv suva' },
  { name: '塔韦乌尼', code: 'TVU', region: '斐济', keywords: '塔韦乌尼 斐济 tvu taveuni' },
  { name: '帕皮提', code: 'PPT', region: '法属波利尼西亚', keywords: '帕皮提 大溪地 法属波利尼西亚 ppt papeete tahiti' },
  { name: '波拉波拉', code: 'BOB', region: '法属波利尼西亚', keywords: '波拉波拉 大溪地 bob bora bora' },
  { name: '朗吉罗阿', code: 'RGI', region: '法属波利尼西亚', keywords: '朗吉罗阿 大溪地 rgi rangiroa' },
  { name: '莫雷阿', code: 'MOZ', region: '法属波利尼西亚', keywords: '莫雷阿 大溪地 moz moorea' },

  { name: '马尔代夫', code: '', region: '国家', keywords: '马尔代夫 maldives' },
  { name: '菲律宾', code: '', region: '国家', keywords: '菲律宾 philippines' },
  { name: '泰国', code: '', region: '国家', keywords: '泰国 thailand' },
  { name: '日本', code: '', region: '国家', keywords: '日本 japan' },
  { name: '新加坡', code: '', region: '国家', keywords: '新加坡 singapore' },
  { name: '帕劳', code: '', region: '国家', keywords: '帕劳 palau' }
];

var PLACE_UTC_OFFSETS = {
  CKG: 8,
  HKG: 8,
  PVG: 8,
  SHA: 8,
  PEK: 8,
  PKX: 8,
  CAN: 8,
  SZX: 8,
  TFU: 8,
  CTU: 8,
  HGH: 8,
  NKG: 8,
  WUH: 8,
  XIY: 8,
  SYX: 8,
  MNL: 8,
  CEB: 8,
  ROR: 9,
  MLE: 5,
  GAN: 5,
  NRT: 9,
  HND: 9,
  KIX: 9,
  OKA: 9,
  ISG: 9,
  HKT: 7,
  BKK: 7,
  CNX: 7,
  DPS: 8,
  SIN: 8,
  TWU: 8,
  MDC: 8,
  LBJ: 8,
  HRG: 2,
  CAI: 2,
  CGK: 7,
  SUB: 7,
  YIA: 7,
  KNO: 7,
  PLM: 7,
  PDG: 7,
  TKG: 7,
  BTH: 7,
  TNJ: 7,
  BPN: 8,
  UPG: 8,
  LOP: 8,
  AMQ: 9,
  SOQ: 9,
  BIK: 9,
  TIM: 9,
  DJJ: 9,
  SYD: 10,
  MEL: 10,
  BNE: 10,
  CNS: 10,
  HBA: 10,
  DRW: 9.5,
  PER: 8,
  ADL: 9.5,
  GUM: 10,
  SPN: 10,
  TKK: 10,
  YAP: 10,
  PNI: 11,
  马尔代夫: 5,
  菲律宾: 8,
  泰国: 7,
  日本: 9,
  新加坡: 8,
  帕劳: 9,
  马来西亚: 8,
  印度尼西亚: 8,
  越南: 7,
  韩国: 9,
  中国台湾: 8
};

var PLACE_REGION_UTC_OFFSETS = {
  中国: 8,
  中国香港: 8,
  中国澳门: 8,
  中国台湾: 8,
  菲律宾: 8,
  马来西亚: 8,
  新加坡: 8,
  文莱: 8,
  印度尼西亚: 8,
  泰国: 7,
  越南: 7,
  柬埔寨: 7,
  老挝: 7,
  缅甸: 6.5,
  日本: 9,
  韩国: 9,
  帕劳: 9,
  东帝汶: 9,
  马尔代夫: 5,
  埃及: 2,
  阿联酋: 4,
  卡塔尔: 3,
  巴林: 3,
  科威特: 3,
  沙特阿拉伯: 3,
  阿曼: 4,
  约旦: 3,
  以色列: 2,
  土耳其: 3,
  斯里兰卡: 5.5,
  塞舌尔: 4,
  毛里求斯: 4,
  留尼汪: 4,
  马达加斯加: 3,
  科摩罗: 3,
  莫桑比克: 2,
  澳大利亚: 10,
  新西兰: 12,
  斐济: 12,
  法属波利尼西亚: -10,
  关岛: 10,
  北马里亚纳: 10,
  密克罗尼西亚: 11
};

function placeUtcOffset(value) {
  var text = String(value || '').trim();
  if (!text) {
    return null;
  }

  var matched = null;
  for (var i = 0; i < PLACE_OPTIONS.length; i += 1) {
    var place = PLACE_OPTIONS[i];
    if (place.code && text.indexOf(place.code) > -1) {
      matched = place;
      break;
    }
  }
  if (!matched) {
    for (var j = 0; j < PLACE_OPTIONS.length; j += 1) {
      if (text.indexOf(PLACE_OPTIONS[j].name) > -1) {
        matched = PLACE_OPTIONS[j];
        break;
      }
    }
  }
  if (!matched) {
    return null;
  }

  var key = matched.code || matched.name;
  var offset = PLACE_UTC_OFFSETS[key];
  if (offset === undefined) {
    offset = PLACE_REGION_UTC_OFFSETS[matched.region];
  }
  return offset === undefined ? null : offset;
}

PLACE_OPTIONS.forEach(function (place) {
  place.searchText = [place.name, place.code, place.region, place.keywords]
    .join(' ')
    .toLowerCase();
});

var PLACE_VIEW_OPTIONS = PLACE_OPTIONS.map(function (place) {
  return {
    name: place.name,
    code: place.code,
    region: place.region
  };
});

var AIRLINE_OPTIONS = [
  '国泰航空',
  '香港航空',
  '香港快运',
  '中国国际航空',
  '中国东方航空',
  '中国南方航空',
  '四川航空',
  '重庆航空',
  '厦门航空',
  '深圳航空',
  '山东航空',
  '春秋航空',
  '吉祥航空',
  '澳门航空',
  '中华航空',
  '长荣航空',
  '新加坡航空',
  '酷航',
  '亚洲航空',
  '宿务太平洋航空',
  '菲律宾航空',
  '泰国国际航空',
  '曼谷航空',
  '日本航空',
  '全日空',
  '大韩航空',
  '韩亚航空',
  '阿联酋航空',
  '卡塔尔航空',
  '其他'
];

var AIRLINE_CODES = {
  国泰航空: 'CX',
  香港航空: 'HX',
  香港快运: 'UO',
  中国国际航空: 'CA',
  中国东方航空: 'MU',
  中国南方航空: 'CZ',
  四川航空: '3U',
  重庆航空: 'OQ',
  厦门航空: 'MF',
  深圳航空: 'ZH',
  山东航空: 'SC',
  春秋航空: '9C',
  吉祥航空: 'HO',
  澳门航空: 'NX',
  中华航空: 'CI',
  长荣航空: 'BR',
  新加坡航空: 'SQ',
  酷航: 'TR',
  亚洲航空: 'AK',
  宿务太平洋航空: '5J',
  菲律宾航空: 'PR',
  泰国国际航空: 'TG',
  曼谷航空: 'PG',
  日本航空: 'JL',
  全日空: 'NH',
  大韩航空: 'KE',
  韩亚航空: 'OZ',
  阿联酋航空: 'EK',
  卡塔尔航空: 'QR',
  其他: ''
};

function sanitizeFlightNo(value) {
  return String(value || '')
    .replace(/[^0-9A-Za-z]/g, '')
    .toUpperCase();
}

function getFlightNoHistory() {
  try {
    var history = wx.getStorageSync('flightNoHistory');
    if (!Array.isArray(history)) {
      return [];
    }
    return history.map(sanitizeFlightNo).filter(Boolean);
  } catch (error) {
    return [];
  }
}

function saveFlightNoHistory(flightNo) {
  var value = sanitizeFlightNo(flightNo);
  if (!value) {
    return;
  }
  var history = getFlightNoHistory().filter(function (item) {
    return item !== value;
  });
  history.unshift(value);
  try {
    wx.setStorageSync('flightNoHistory', history.slice(0, 30));
  } catch (error) {}
}

function flightNoOptionsFor(flights) {
  var options = ['手动输入'].concat(getFlightNoHistory());
  (flights || []).forEach(function (flight) {
    var flightNo = sanitizeFlightNo(flight.flightNo);
    if (flightNo && options.indexOf(flightNo) === -1) {
      options.push(flightNo);
    }
  });
  return options;
}

function splitRoute(location) {
  var text = String(location || '').trim();
  var parts = text.split(/\s*(?:→|->|\/|—|-)\s*/);
  if (parts.length >= 2) {
    return {
      from: parts[0].trim(),
      to: parts[1].trim()
    };
  }
  return {
    from: '',
    to: text
  };
}

function parseFlightDateTime(date, time) {
  if (!date || !time) {
    return null;
  }
  var dateParts = String(date).split('-');
  var timeParts = String(time).split(':');
  if (dateParts.length < 3 || timeParts.length < 2) {
    return null;
  }
  var value = new Date(
    Number(dateParts[0]),
    Number(dateParts[1]) - 1,
    Number(dateParts[2]),
    Number(timeParts[0]),
    Number(timeParts[1])
  );
  return isNaN(value.getTime()) ? null : value;
}

var DATE_YEARS = [];
var CURRENT_YEAR = new Date().getFullYear();
for (var yearCursor = 2018; yearCursor <= CURRENT_YEAR + 6; yearCursor += 1) {
  DATE_YEARS.push(String(yearCursor));
}

var DATE_MONTHS = [];
var DATE_DAYS = [];
var DATE_HOURS = [];
var DATE_MINUTES = [];
for (var monthCursor = 1; monthCursor <= 12; monthCursor += 1) {
  DATE_MONTHS.push(pad(monthCursor) + ' 月');
}
for (var dayCursor = 1; dayCursor <= 31; dayCursor += 1) {
  DATE_DAYS.push(pad(dayCursor) + ' 日');
}
for (var hourCursor = 0; hourCursor < 24; hourCursor += 1) {
  DATE_HOURS.push(pad(hourCursor) + ' 时');
}
for (var minuteCursor = 0; minuteCursor < 60; minuteCursor += 1) {
  DATE_MINUTES.push(pad(minuteCursor) + ' 分');
}

var DATE_TIME_COLUMNS = [
  DATE_YEARS,
  DATE_MONTHS,
  DATE_DAYS,
  DATE_HOURS,
  DATE_MINUTES
];

function dateTimePickerValue(date, time) {
  var value = parseFlightDateTime(date, time) || new Date();
  var yearIndex = DATE_YEARS.indexOf(String(value.getFullYear()));
  if (yearIndex < 0) {
    yearIndex = DATE_YEARS.length - 1;
  }
  return [
    yearIndex,
    value.getMonth(),
    value.getDate() - 1,
    value.getHours(),
    value.getMinutes()
  ];
}

function dateTimeFromPicker(value) {
  var year = Number(DATE_YEARS[value[0]]);
  var month = Number(value[1]) + 1;
  var maxDay = new Date(year, month, 0).getDate();
  var day = Math.min(Number(value[2]) + 1, maxDay);
  var hour = Number(value[3]);
  var minute = Number(value[4]);
  var normalizedValue = [
    Number(value[0]),
    Number(value[1]),
    day - 1,
    hour,
    minute
  ];
  return {
    date: year + '-' + pad(month) + '-' + pad(day),
    time: pad(hour) + ':' + pad(minute),
    value: normalizedValue
  };
}

function formatFlightDuration(minutes) {
  var total = Math.round(minutes);
  if (!isFinite(total) || total <= 0) {
    return '';
  }
  var hours = Math.floor(total / 60);
  var mins = total % 60;
  if (hours && mins) {
    return hours + 'h' + pad(mins) + 'm';
  }
  if (hours) {
    return hours + 'h';
  }
  return mins + 'm';
}

function computeFlightDuration(flight) {
  var start = parseFlightDateTime(flight.date, flight.time);
  if (!start) {
    return '';
  }

  var arrivalDate = flight.arrivalDate || flight.date;
  var end = parseFlightDateTime(arrivalDate, flight.arrivalTime);
  if (!end) {
    return '';
  }

  if (!flight.arrivalDate && end <= start) {
    end = new Date(
      end.getFullYear(),
      end.getMonth(),
      end.getDate() + 1,
      end.getHours(),
      end.getMinutes()
    );
  }

  var localMinutes = (end.getTime() - start.getTime()) / 60000;
  var departureOffset = placeUtcOffset(flight.from);
  var arrivalOffset = placeUtcOffset(flight.to);
  var offsetMinutes =
    departureOffset !== null && arrivalOffset !== null
      ? (arrivalOffset - departureOffset) * 60
      : 0;

  // 出发和抵达都是当地时间，换算到 UTC 后再计算真实飞行时长。
  return formatFlightDuration(localMinutes - offsetMinutes);
}

function emptyBooking() {
  return {
    key: itemKey('booking'),
    name: '',
    detail: '',
    done: false
  };
}

function emptyTodo() {
  return {
    key: itemKey('todo'),
    text: '',
    done: false
  };
}

function normalizeFlight(flight) {
  var from = flight.from || '';
  var to = flight.to || '';
  if (!from && !to && flight.location) {
    var route = splitRoute(flight.location);
    from = route.from;
    to = route.to;
  }
  var airline = flight.airline || '';
  var flightNo = sanitizeFlightNo(flight.flightNo || flight.flightInfo);
  var normalized = {
    key: itemKey('flight'),
    airline: airline,
    airlineIndex: Math.max(0, AIRLINE_OPTIONS.indexOf(airline)),
    flightNo: flightNo,
    flightNoIndex: 0,
    date: flight.date || '',
    time: flight.time || '',
    arrivalDate: flight.arrivalDate || '',
    arrivalTime: flight.arrivalTime || '',
    from: from,
    to: to,
    duration: '',
    swipeOffset: 0
  };
  normalized.duration =
    computeFlightDuration(normalized) || flight.duration || '';
  normalized.departPickerValue = dateTimePickerValue(
    normalized.date,
    normalized.time
  );
  normalized.arrivalPickerValue = dateTimePickerValue(
    normalized.arrivalDate,
    normalized.arrivalTime
  );
  return normalized;
}

function emptyFlight() {
  return {
    key: itemKey('flight'),
    airline: '',
    airlineIndex: 0,
    flightNo: '',
    flightNoIndex: 0,
    date: '',
    time: '',
    arrivalDate: '',
    arrivalTime: '',
    from: '',
    to: '',
    duration: '',
    swipeOffset: 0,
    departPickerValue: dateTimePickerValue('', ''),
    arrivalPickerValue: dateTimePickerValue('', '')
  };
}

function totalOf(costs) {
  var total = 0;
  (costs || []).forEach(function (cost) {
    total += Number(cost.amount) || 0;
  });
  return Math.round(total * 100) / 100;
}

Page({
  data: {
    loading: true,
    loadError: '',
    planId: '',
    destination: '',
    departDate: '',
    departTime: '',
    returnDate: '',
    returnTime: '',
    shop: '',
    filteredPlaces: PLACE_VIEW_OPTIONS,
    airlineOptions: AIRLINE_OPTIONS,
    filteredAirlines: AIRLINE_OPTIONS,
    airlinePickerVisible: false,
    airlinePickerIndex: 0,
    airlineSearch: '',
    flightNoOptions: flightNoOptionsFor([]),
    filteredFlightNos: [],
    flightNoPickerVisible: false,
    flightNoPickerIndex: 0,
    flightNoSearch: '',
    dateTimeColumns: DATE_TIME_COLUMNS,
    placePickerVisible: false,
    placePickerIndex: 0,
    placePickerSide: 'from',
    placeSideLabel: '出发地',
    placeSearch: '',
    flights: [emptyFlight()],
    bookings: [emptyBooking()],
    todos: [emptyTodo()],
    costs: [{ key: costKey(), name: '', amount: '' }],
    totalCost: '0',
    today: '',
    saving: false,
    deleting: false,
    autoSaveStatus: '',
    lastSavedLabel: '',
    storageMode: 'cloud'
  },

  onLoad: function (options) {
    var system = wx.getWindowInfo
      ? wx.getWindowInfo()
      : wx.getSystemInfoSync();
    this._rpx = (system.windowWidth || 375) / 750;
    var today = todayString();
    var time = currentTimeString();
    var id = options && options.id
      ? decodeURIComponent(String(options.id))
      : '';

    this._planId = id;
    var mode = id
      ? id.indexOf('local_') === 0
        ? 'local'
        : 'cloud'
      : storageMode.get('plans');
    this.setData({
      storageMode: mode,
      today: today,
      planId: id,
      loading: !!id,
      departDate: today,
      returnDate: today,
      departTime: time,
      returnTime: time
    });

    wx.setNavigationBarTitle({
      title: id ? '编辑潜水计划' : '新建潜水计划'
    });

    if (id) {
      this.loadPlan(id);
    }
  },

  onStorageModeChange: function (event) {
    if (this.data.planId) {
      return;
    }
    var mode =
      event.currentTarget.dataset.mode === 'local' ? 'local' : 'cloud';
    this.setData({ storageMode: mode });
    storageMode.set('plans', mode);
  },

  loadPlan: function (id) {
    var self = this;

    if (id.indexOf('local_') === 0) {
      var localPlan = localStore.get('plans', id);
      if (!localPlan) {
        this.setData({
          loading: false,
          loadError: '没有找到这份本地计划'
        });
        return;
      }
      this.applyPlan(localPlan);
      return;
    }

    wx.cloud
      .database()
      .collection(config.plansCollection)
      .doc(id)
      .get()
      .then(function (res) {
        var plan = res.data;
        if (!plan) {
          throw new Error('计划不存在');
        }
        self.applyPlan(plan);
      })
      .catch(function (error) {
        var message =
          (error && (error.errMsg || error.message)) || '读取潜水计划失败';
        if (message.indexOf('collection not exists') > -1) {
          message =
            '云数据库集合不存在，请先创建 ' +
            config.plansCollection +
            ' 集合';
        }
        self.setData({ loading: false, loadError: message });
      });
  },

  applyPlan: function (plan) {
        var self = this;
        var costs = Array.isArray(plan.costs) && plan.costs.length
          ? plan.costs.map(function (cost) {
              return {
                key: costKey(),
                name: cost.name || '',
                amount:
                  cost.amount === undefined || cost.amount === null
                    ? ''
                    : String(cost.amount)
              };
            })
          : [{ key: costKey(), name: '', amount: '' }];

        var flights = Array.isArray(plan.flights) && plan.flights.length
          ? plan.flights.map(normalizeFlight)
          : plan.flightInfo
            ? [normalizeFlight({ flightInfo: plan.flightInfo })]
            : [emptyFlight()];
        var flightNoOptions = flightNoOptionsFor(flights);
        flights = flights.map(function (flight) {
          return Object.assign({}, flight, {
            flightNoIndex: Math.max(
              0,
              flightNoOptions.indexOf(flight.flightNo)
            )
          });
        });

        var bookings = Array.isArray(plan.bookings) && plan.bookings.length
          ? plan.bookings.map(function (booking) {
              return {
                key: itemKey('booking'),
                name: booking.name || '',
                detail: booking.detail || '',
                done: Boolean(booking.done)
              };
            })
          : [emptyBooking()];

        var todos = Array.isArray(plan.todos) && plan.todos.length
          ? plan.todos.map(function (todo) {
              return {
                key: itemKey('todo'),
                text: todo.text || '',
                done: Boolean(todo.done)
              };
            })
          : [emptyTodo()];

        self._planId = plan._id;
        self.setData({
          loading: false,
          planId: plan._id,
          storageMode:
            self._planId && self._planId.indexOf('local_') === 0
              ? 'local'
              : 'cloud',
          destination: plan.destination || '',
          departDate: plan.departDate || self.data.today,
          departTime: plan.departTime || self.data.departTime,
          returnDate: plan.returnDate || self.data.today,
          returnTime: plan.returnTime || self.data.returnTime,
          shop: plan.shop || '',
          flights: flights,
          flightNoOptions: flightNoOptions,
          bookings: bookings,
          todos: todos,
          costs: costs,
          totalCost: String(totalOf(costs))
        });
  },

  scheduleAutoSave: function () {
    var self = this;
    this._dirty = true;
    if (this._saving) {
      this._pendingSave = true;
    }
    if (this._autoSaveTimer) {
      clearTimeout(this._autoSaveTimer);
    }
    this._autoSaveTimer = setTimeout(function () {
      self._autoSaveTimer = null;
      self.save({ silent: true });
    }, 800);
  },

  onHide: function () {
    if (this._autoSaveTimer) {
      clearTimeout(this._autoSaveTimer);
      this._autoSaveTimer = null;
    }
    if (this._dirty && !this._saving) {
      this.save({ silent: true });
    }
  },

  onFieldInput: function (event) {
    var field = event.currentTarget.dataset.field;
    if (!field) {
      return;
    }
    var patch = {};
    patch[field] = event.detail.value;
    this.setData(patch);
    this.scheduleAutoSave();
  },

  onFlightDepartDateTimeChange: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var flights = this.data.flights.slice();
    if (!flights[index]) {
      return;
    }
    var picked = dateTimeFromPicker(event.detail.value);
    flights[index].date = picked.date;
    flights[index].time = picked.time;
    flights[index].departPickerValue = picked.value;
    flights[index].duration = computeFlightDuration(flights[index]);
    this.setData({ flights: flights });
    this.scheduleAutoSave();
  },

  onFlightArrivalDateTimeChange: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var flights = this.data.flights.slice();
    if (!flights[index]) {
      return;
    }
    var picked = dateTimeFromPicker(event.detail.value);
    flights[index].arrivalDate = picked.date;
    flights[index].arrivalTime = picked.time;
    flights[index].arrivalPickerValue = picked.value;
    flights[index].duration = computeFlightDuration(flights[index]);
    this.setData({ flights: flights });
    this.scheduleAutoSave();
  },

  openPlacePicker: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var side = event.currentTarget.dataset.side === 'to' ? 'to' : 'from';
    if (this._placeSearchTimer) {
      clearTimeout(this._placeSearchTimer);
      this._placeSearchTimer = null;
    }
    this.setData({
      placePickerVisible: true,
      placePickerIndex: index,
      placePickerSide: side,
      placeSideLabel: side === 'to' ? '目的地' : '出发地',
      placeSearch: '',
      filteredPlaces: PLACE_VIEW_OPTIONS
    });
  },

  closePlacePicker: function () {
    if (this._placeSearchTimer) {
      clearTimeout(this._placeSearchTimer);
      this._placeSearchTimer = null;
    }
    this.setData({
      placePickerVisible: false,
      placeSearch: '',
      filteredPlaces: PLACE_VIEW_OPTIONS
    });
  },

  onPlaceSearchInput: function (event) {
    var self = this;
    var value = event.detail.value;
    this.setData({ placeSearch: value });

    if (this._placeSearchTimer) {
      clearTimeout(this._placeSearchTimer);
    }
    this._placeSearchTimer = setTimeout(function () {
      var keyword = String(value || '').trim().toLowerCase();
      var filtered = PLACE_OPTIONS.filter(function (place) {
        return place.searchText.indexOf(keyword) > -1;
      })
        .slice(0, 40)
        .map(function (place) {
          return {
            name: place.name,
            code: place.code,
            region: place.region
          };
        });
      self._placeSearchTimer = null;
      self.setData({ filteredPlaces: filtered });
    }, 180);
  },

  selectPlace: function (event) {
    if (this._placeSearchTimer) {
      clearTimeout(this._placeSearchTimer);
      this._placeSearchTimer = null;
    }
    var name = event.currentTarget.dataset.name;
    var code = event.currentTarget.dataset.code;
    var index = this.data.placePickerIndex;
    var side = this.data.placePickerSide;
    var flights = this.data.flights.slice();
    if (!flights[index]) {
      return;
    }
    flights[index][side] = code ? name + ' ' + code : name;
    this.setData({
      flights: flights,
      placePickerVisible: false,
      placeSearch: '',
      filteredPlaces: PLACE_VIEW_OPTIONS
    });
    this.scheduleAutoSave();
  },

  useCustomPlace: function () {
    if (this._placeSearchTimer) {
      clearTimeout(this._placeSearchTimer);
      this._placeSearchTimer = null;
    }
    var text = String(this.data.placeSearch || '').trim();
    if (!text) {
      return;
    }
    var index = this.data.placePickerIndex;
    var side = this.data.placePickerSide;
    var flights = this.data.flights.slice();
    if (!flights[index]) {
      return;
    }
    flights[index][side] = text;
    this.setData({
      flights: flights,
      placePickerVisible: false,
      placeSearch: '',
      filteredPlaces: PLACE_VIEW_OPTIONS
    });
    this.scheduleAutoSave();
  },

  noop: function () {},

  openAirlinePicker: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    if (this._airlineSearchTimer) {
      clearTimeout(this._airlineSearchTimer);
      this._airlineSearchTimer = null;
    }
    this.setData({
      airlinePickerVisible: true,
      airlinePickerIndex: index,
      airlineSearch: '',
      filteredAirlines: AIRLINE_OPTIONS
    });
  },

  closeAirlinePicker: function () {
    if (this._airlineSearchTimer) {
      clearTimeout(this._airlineSearchTimer);
      this._airlineSearchTimer = null;
    }
    this.setData({
      airlinePickerVisible: false,
      airlineSearch: '',
      filteredAirlines: AIRLINE_OPTIONS
    });
  },

  onAirlineSearchInput: function (event) {
    var self = this;
    var value = event.detail.value;
    this.setData({ airlineSearch: value });

    if (this._airlineSearchTimer) {
      clearTimeout(this._airlineSearchTimer);
    }
    this._airlineSearchTimer = setTimeout(function () {
      var keyword = String(value || '').trim().toLowerCase();
      var filtered = AIRLINE_OPTIONS.filter(function (name) {
        var text = [name, AIRLINE_CODES[name] || ''].join(' ').toLowerCase();
        return text.indexOf(keyword) > -1;
      });
      self._airlineSearchTimer = null;
      self.setData({ filteredAirlines: filtered });
    }, 150);
  },

  selectAirline: function (event) {
    if (this._airlineSearchTimer) {
      clearTimeout(this._airlineSearchTimer);
      this._airlineSearchTimer = null;
    }
    var name = event.currentTarget.dataset.name;
    var index = this.data.airlinePickerIndex;
    var airlineIndex = AIRLINE_OPTIONS.indexOf(name);
    var flights = this.data.flights.slice();
    if (!flights[index]) {
      return;
    }
    flights[index].airline = name;
    flights[index].airlineIndex = airlineIndex >= 0 ? airlineIndex : 0;
    this.setData({
      flights: flights,
      airlinePickerVisible: false,
      airlineSearch: '',
      filteredAirlines: AIRLINE_OPTIONS
    });
    this.scheduleAutoSave();
  },

  openFlightNoPicker: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var options = this.data.flightNoOptions.filter(function (item) {
      return item !== '手动输入';
    });
    this.setData({
      flightNoPickerVisible: true,
      flightNoPickerIndex: index,
      flightNoSearch: '',
      filteredFlightNos: options
    });
  },

  closeFlightNoPicker: function () {
    this.setData({
      flightNoPickerVisible: false,
      flightNoSearch: '',
      filteredFlightNos: []
    });
  },

  onFlightNoSearchInput: function (event) {
    var keyword = String(event.detail.value || '').trim().toLowerCase();
    var options = this.data.flightNoOptions
      .filter(function (item) {
        return item !== '手动输入';
      })
      .filter(function (item) {
        return item.toLowerCase().indexOf(keyword) > -1;
      });
    this.setData({
      flightNoSearch: event.detail.value,
      filteredFlightNos: options
    });
  },

  selectFlightNo: function (event) {
    var value = sanitizeFlightNo(event.currentTarget.dataset.name);
    var index = this.data.flightNoPickerIndex;
    var flights = this.data.flights.slice();
    if (!flights[index] || !value) {
      return;
    }
    flights[index].flightNo = value;
    flights[index].flightNoIndex = this.data.flightNoOptions.indexOf(value);
    this.setData({
      flights: flights,
      flightNoPickerVisible: false,
      flightNoSearch: '',
      filteredFlightNos: []
    });
    this.scheduleAutoSave();
  },

  useSearchedFlightNo: function () {
    var index = this.data.flightNoPickerIndex;
    var value = sanitizeFlightNo(this.data.flightNoSearch);
    if (!value) {
      wx.showToast({
        title: '请先输入数字或字母',
        icon: 'none'
      });
      return;
    }

    saveFlightNoHistory(value);
    var options = this.data.flightNoOptions.slice();
    if (options.indexOf(value) === -1) {
      options.splice(1, 0, value);
    }
    var flights = this.data.flights.slice();
    if (!flights[index]) {
      return;
    }
    flights[index].flightNo = value;
    flights[index].flightNoIndex = options.indexOf(value);
    this.setData({
      flights: flights,
      flightNoOptions: options,
      flightNoPickerVisible: false,
      flightNoSearch: '',
      filteredFlightNos: []
    });
    this.scheduleAutoSave();
  },



  addFlight: function () {
    this.setData({
      flights: this.data.flights.concat([emptyFlight()])
    });
    this.scheduleAutoSave();
  },

  onFlightTouchStart: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var touch = event.touches && event.touches[0];
    if (!touch) {
      return;
    }

    var flights = this.data.flights.map(function (item, itemIndex) {
      if (itemIndex !== index && item.swipeOffset) {
        return Object.assign({}, item, { swipeOffset: 0 });
      }
      return item;
    });
    this.setData({ flights: flights });

    this._flightSwipe = {
      index: index,
      startX: touch.clientX,
      startY: touch.clientY,
      startOffset: this.data.flights[index].swipeOffset || 0,
      horizontal: false
    };
  },

  onFlightTouchMove: function (event) {
    var swipe = this._flightSwipe;
    var touch = event.touches && event.touches[0];
    if (!swipe || !touch) {
      return;
    }

    var dx = touch.clientX - swipe.startX;
    var dy = touch.clientY - swipe.startY;
    if (!swipe.horizontal) {
      if (Math.abs(dy) > Math.abs(dx)) {
        return;
      }
      if (Math.abs(dx) < 4) {
        return;
      }
      swipe.horizontal = true;
    }

    var maxOffset = -78 * (this._rpx || 0.5);
    var offset = Math.max(
      maxOffset,
      Math.min(0, swipe.startOffset + dx)
    );
    var patch = {};
    patch['flights[' + swipe.index + '].swipeOffset'] = offset;
    this.setData(patch);
  },

  onFlightTouchEnd: function () {
    var swipe = this._flightSwipe;
    this._flightSwipe = null;
    if (!swipe) {
      return;
    }

    var maxOffset = -78 * (this._rpx || 0.5);
    var flights = this.data.flights.slice();
    var item = flights[swipe.index];
    if (!item) {
      return;
    }
    item.swipeOffset =
      item.swipeOffset < maxOffset / 2 ? maxOffset : 0;
    this.setData({ flights: flights });
  },

  removeFlight: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var flights = this.data.flights.filter(function (item, itemIndex) {
      return itemIndex !== index;
    });
    this.setData({
      flights: flights.length ? flights : [emptyFlight()]
    });
    this.scheduleAutoSave();
  },

  onBookingNameInput: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var bookings = this.data.bookings.slice();
    if (!bookings[index]) {
      return;
    }
    bookings[index].name = event.detail.value;
    this.setData({ bookings: bookings });
    this.scheduleAutoSave();
  },

  onBookingDetailInput: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var bookings = this.data.bookings.slice();
    if (!bookings[index]) {
      return;
    }
    bookings[index].detail = event.detail.value;
    this.setData({ bookings: bookings });
    this.scheduleAutoSave();
  },

  toggleBooking: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var bookings = this.data.bookings.slice();
    if (!bookings[index]) {
      return;
    }
    bookings[index].done = !bookings[index].done;
    this.setData({ bookings: bookings });
    this.scheduleAutoSave();
  },

  addBooking: function () {
    this.setData({
      bookings: this.data.bookings.concat([emptyBooking()])
    });
    this.scheduleAutoSave();
  },

  removeBooking: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var bookings = this.data.bookings.filter(function (item, itemIndex) {
      return itemIndex !== index;
    });
    this.setData({
      bookings: bookings.length ? bookings : [emptyBooking()]
    });
    this.scheduleAutoSave();
  },

  onTodoTextInput: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var todos = this.data.todos.slice();
    if (!todos[index]) {
      return;
    }
    todos[index].text = event.detail.value;
    this.setData({ todos: todos });
    this.scheduleAutoSave();
  },

  toggleTodo: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var todos = this.data.todos.slice();
    if (!todos[index]) {
      return;
    }
    todos[index].done = !todos[index].done;
    this.setData({ todos: todos });
    this.scheduleAutoSave();
  },

  addTodo: function () {
    this.setData({
      todos: this.data.todos.concat([emptyTodo()])
    });
    this.scheduleAutoSave();
  },

  removeTodo: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var todos = this.data.todos.filter(function (item, itemIndex) {
      return itemIndex !== index;
    });
    this.setData({
      todos: todos.length ? todos : [emptyTodo()]
    });
    this.scheduleAutoSave();
  },

  onDepartDateChange: function (event) {
    var date = event.detail.value;
    var patch = {
      departDate: date
    };
    if (this.data.returnDate < date) {
      patch.returnDate = date;
    }
    this.setData(patch);
    this.scheduleAutoSave();
  },

  onReturnDateChange: function (event) {
    this.setData({ returnDate: event.detail.value });
    this.scheduleAutoSave();
  },

  onDepartTimeChange: function (event) {
    this.setData({ departTime: event.detail.value });
    this.scheduleAutoSave();
  },

  onReturnTimeChange: function (event) {
    this.setData({ returnTime: event.detail.value });
    this.scheduleAutoSave();
  },

  onCostNameInput: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var costs = this.data.costs.slice();
    if (!costs[index]) {
      return;
    }
    costs[index].name = event.detail.value;
    this.setData({ costs: costs });
    this.scheduleAutoSave();
  },

  onCostAmountInput: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var costs = this.data.costs.slice();
    if (!costs[index]) {
      return;
    }
    costs[index].amount = event.detail.value;
    this.setData({
      costs: costs,
      totalCost: String(totalOf(costs))
    });
    this.scheduleAutoSave();
  },

  addCost: function () {
    this.setData({
      costs: this.data.costs.concat([
        { key: costKey(), name: '', amount: '' }
      ])
    });
    this.scheduleAutoSave();
  },

  removeCost: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    if (this.data.costs.length <= 1) {
      this.setData({
        costs: [{ key: costKey(), name: '', amount: '' }],
        totalCost: '0'
      });
      this.scheduleAutoSave();
      return;
    }
    var costs = this.data.costs.filter(function (item, itemIndex) {
      return itemIndex !== index;
    });
    this.setData({
      costs: costs,
      totalCost: String(totalOf(costs))
    });
    this.scheduleAutoSave();
  },

  validate: function () {
    if (!this.data.destination.trim()) {
      return '请填写目的地';
    }
    if (!this.data.departDate || !this.data.returnDate) {
      return '请选择往返日期';
    }
    if (this.data.returnDate < this.data.departDate) {
      return '返程日期不能早于出发日期';
    }
    if (
      this.data.returnDate === this.data.departDate &&
      this.data.returnTime < this.data.departTime
    ) {
      return '返程时间不能早于出发时间';
    }

    for (var i = 0; i < this.data.costs.length; i += 1) {
      var cost = this.data.costs[i];
      if (!cost.name && !cost.amount) {
        continue;
      }
      var amount = Number(cost.amount);
      if (
        !isFinite(amount) ||
        amount < 0
      ) {
        return '费用金额格式不正确';
      }
    }
    return '';
  },

  save: function (options) {
    var self = this;
    var silent = Boolean(options && options.silent);

    if (this._saving) {
      if (silent) {
        this._pendingSave = true;
      }
      return;
    }

    if (!this.data.destination.trim()) {
      if (silent) {
        this.setData({ autoSaveStatus: 'waiting' });
      } else {
        wx.showToast({ title: '请填写目的地', icon: 'none' });
      }
      return;
    }

    var error = this.validate();
    if (error) {
      if (silent) {
        this.setData({ autoSaveStatus: 'error' });
      } else {
        wx.showToast({ title: error, icon: 'none' });
      }
      return;
    }

    this._saving = true;
    this.setData({
      saving: true,
      autoSaveStatus: 'saving'
    });
    var costs = this.data.costs
      .filter(function (cost) {
        return cost.name || cost.amount;
      })
      .map(function (cost) {
        return {
          name: String(cost.name || '').trim() || '其他',
          amount: Number(cost.amount) || 0
        };
      });

    var flights = this.data.flights
      .map(function (flight) {
        var from = String(flight.from || '').trim();
        var to = String(flight.to || '').trim();
        return {
          airline: flight.airline || '',
          flightNo: sanitizeFlightNo(flight.flightNo),
          date: flight.date || '',
          time: flight.time || '',
          arrivalDate: flight.arrivalDate || '',
          arrivalTime: flight.arrivalTime || '',
          from: from,
          to: to,
          duration:
            computeFlightDuration(flight) ||
            String(flight.duration || '').trim(),
          location: [from, to].filter(Boolean).join(' → '),
          flightInfo: String(flight.flightNo || '').trim()
        };
      })
      .filter(function (flight) {
        return (
          flight.flightNo ||
          flight.date ||
          flight.time ||
          flight.from ||
          flight.to ||
          flight.duration
        );
      });

    flights.forEach(function (flight) {
      saveFlightNoHistory(flight.flightNo);
    });

    var bookings = this.data.bookings
      .filter(function (booking) {
        return booking.name || booking.detail;
      })
      .map(function (booking) {
        return {
          name: String(booking.name || '').trim(),
          detail: String(booking.detail || '').trim(),
          done: Boolean(booking.done)
        };
      });

    var todos = this.data.todos
      .filter(function (todo) {
        return String(todo.text || '').trim();
      })
      .map(function (todo) {
        return {
          text: String(todo.text || '').trim(),
          done: Boolean(todo.done)
        };
      });

    var payload = {
      destination: this.data.destination.trim(),
      departDate: this.data.departDate,
      departTime: this.data.departTime,
      returnDate: this.data.returnDate,
      returnTime: this.data.returnTime,
      shop: this.data.shop.trim(),
      flights: flights,
      flightInfo: flights
        .map(function (flight) {
          return [
            flight.airline,
            flight.flightNo,
            flight.date,
            flight.time,
            [flight.arrivalDate, flight.arrivalTime]
              .filter(Boolean)
              .join(' '),
            flight.from && flight.to
              ? flight.from + ' → ' + flight.to
              : flight.from || flight.to,
            flight.duration
          ]
            .filter(Boolean)
            .join(' ');
        })
        .join('\n'),
      bookings: bookings,
      todos: todos,
      costs: costs,
      totalCost: totalOf(costs)
    };

    if (this.data.storageMode === 'local') {
      var saved;
      if (this._planId && this._planId.indexOf('local_') === 0) {
        saved = localStore.update('plans', this._planId, payload);
      } else {
        saved = localStore.add('plans', payload);
      }
      if (!saved) {
        this._saving = false;
        this.setData({
          saving: false,
          autoSaveStatus: 'error'
        });
        if (!silent) {
          wx.showModal({
            title: '保存失败',
            content: '本机存储空间不足，请清理后重试。',
            showCancel: false,
            confirmColor: '#0B3D48'
          });
        }
        return;
      }

      this._planId = saved._id;
      this._saving = false;
      this.setData({
        planId: saved._id,
        saving: false,
        loadError: '',
        autoSaveStatus: 'saved',
        lastSavedLabel: currentTimeLabel()
      });
      if (!silent) {
        wx.showToast({ title: '计划已保存到本地', icon: 'success' });
      }
      self._dirty = false;
      return;
    }

    var database = wx.cloud.database();
    payload.updatedAt = database.serverDate();
    var collection = database.collection(config.plansCollection);
    var action;
    if (this._planId) {
      action = collection.doc(this._planId).update({ data: payload });
    } else {
      payload.createdAt = database.serverDate();
      action = collection.add({ data: payload });
    }

    action
      .then(function (res) {
        if (res && res._id) {
          self._planId = res._id;
          self.setData({ planId: res._id });
        }
        self._saving = false;
        self.setData({
          saving: false,
          loadError: '',
          autoSaveStatus: 'saved',
          lastSavedLabel: currentTimeLabel()
        });

        if (!silent) {
          wx.showToast({ title: '计划已保存', icon: 'success' });
        }

        if (self._pendingSave) {
          self._pendingSave = false;
          self._dirty = true;
          self.save({ silent: true });
        } else {
          self._dirty = false;
        }
      })
      .catch(function (error) {
        self._saving = false;
        self.setData({
          saving: false,
          autoSaveStatus: 'error'
        });
        if (!silent) {
          wx.showModal({
            title: '保存失败',
            content:
              (error && (error.errMsg || error.message)) ||
              '请稍后重试',
            showCancel: false,
            confirmColor: '#0B3D48'
          });
        }
      });
  },

  removePlan: function () {
    var self = this;
    if (!this._planId || this.data.deleting) {
      return;
    }

    wx.showModal({
      title: '删除下一次潜水计划？',
      content: '目的地、往返时间和费用都会从保存位置永久删除。',
      confirmText: '删除',
      confirmColor: '#A4563F',
      success: function (res) {
        if (!res.confirm) {
          return;
        }
        self.setData({ deleting: true });

        if (self._planId.indexOf('local_') === 0) {
          localStore.remove('plans', self._planId);
          wx.showToast({ title: '已删除', icon: 'success' });
          setTimeout(function () {
            wx.navigateBack({
              fail: function () {
                wx.reLaunch({ url: '/pages/index/index' });
              }
            });
          }, 500);
          return;
        }

        wx.cloud
          .database()
          .collection(config.plansCollection)
          .doc(self._planId)
          .remove()
          .then(function () {
            wx.showToast({ title: '已删除', icon: 'success' });
            setTimeout(function () {
              wx.navigateBack({
                fail: function () {
                  wx.reLaunch({ url: '/pages/index/index' });
                }
              });
            }, 500);
          })
          .catch(function (error) {
            self.setData({ deleting: false });
            wx.showModal({
              title: '删除失败',
              content:
                (error && (error.errMsg || error.message)) ||
                '请稍后重试',
              showCancel: false,
              confirmColor: '#0B3D48'
            });
          });
      }
    });
  }
});
