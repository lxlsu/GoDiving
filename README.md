# 潜水日志 · Dive Log

一个记录**水肺潜水**和**自由潜**的微信小程序。除潜水日志外，还包含潜水员档案、潜水装备、潜水证照片和下一次潜水计划。

## 功能

- 首页分为「水肺」和「自由潜」两个记录频道
- 水肺记录：
  - 潜水地点主字段
  - 潜点信息列表，可添加多个潜点，每个潜点包含名称和时间
  - 开始日期到结束日期，结束日期默认等于开始日期
  - 本次瓶数默认按天数 × 3 计算，可手动调整
  - 水温
  - 支持两种排列：按时间、按地点分组
- 自由潜记录：
  - 日期
  - 最大深度
  - 潜水次数
  - 水下时间（可选）
  - 单次最长时间（可选）
  - 水体类型
  - 潜水地点
- 每个频道展示自己的统计和「最近一次潜水」
- 水肺记录保留潜水地点主字段，并增加潜点信息列表；每个潜点可填写名称和时间
- 水肺记录支持填写水温（°C，可选）
- 水肺瓶数默认按行程天数 × 3 自动计算
- 潜水记录按月份分组
- 潜水证支持多张照片上传、查看、逐张下载、全部下载、删除
- 潜水档案：
  - 潜店要求的护照姓名、拼音、酒店房间号、身高、体重、近视度数、脚码、配重重量、等级、证书号、瓶数、上次潜水信息
  - 通用装备列表，不区分水肺和自由潜；每件装备维护「有/无」和「本次是否携带」
  - 设为“无”的装备自动作为租赁需求，同时禁止把“携带”设为是；“配重”统一使用配重重量字段
  - 航班信息和行程项目
  - 可自定义补充信息，应对不同潜店的不同表格要求
  - 潜水瓶数默认取水肺日志总瓶数，也可以在档案里手动修改
  - 潜店资料、装备和补充信息修改后自动保存，停止输入约 0.8 秒即写入
  - 离开档案页或进入“识别潜店表格”前会先完成保存
  - 导出潜水员信息为文本文件，可转发到微信聊天或复制
- 潜店表格智能填写：
  - 粘贴潜店发来的表格文字，自动识别字段并从档案匹配
  - 支持读取剪贴板，也可以先用微信「提取文字」把图片转成文字再粘贴
  - 展示已匹配项、缺失项和未识别项
  - 复制或导出针对该潜店的填写结果
- 潜水计划：
  - 可以保存多条计划，按出发日期查看
  - 计划列表标记「下一次」和「已结束」
  - 计划内所有字段修改后自动保存，保存后停留在当前页
  - 目的地
  - 去程 / 返程日期和时间
  - 潜店
  - 航班表格列合并为「航班号 | 出发 | 抵达 | 飞行时间」
  - 「航班号」单元格内分两行：航空公司和航班号，均通过下拉选择
  - 航空公司支持搜索中文名或代码，例如“香港”“HX”“宿务”“5J”
  - 航班号可以在面板中搜索历史记录；搜索不到时，直接使用输入内容
  - 航班号只允许字母和数字（自动转大写、去掉空格和符号）
  - 使用过的航班号会保存在本机常用列表中
  - 「出发」「抵达」单元格内分两行：第一行地点，第二行日期+时间
  - 出发地点、抵达地点通过可搜索下拉面板选择
  - 起飞日期/时间和到达日期/时间通过一个合并选择器填写，同时选择年月日时分
  - 起飞和到达都按当地时间填写
  - 飞行时间由出发/抵达城市时区 + 起飞/到达日期时间自动计算，不需要手动选择
  - 如果到达日期为空但到达时间早于起飞时间，会按次日到达计算
  - 已内置 170+ 个常用机场/潜水目的地，覆盖中国、港澳台、东南亚、马尔代夫、日本、韩国、埃及、中东、印度洋、澳大利亚、新西兰和太平洋岛屿
  - 支持按城市、机场名、机场代码、国家或地区搜索
  - 时区包含半小时时区，例如缅甸 UTC+6:30、印度/斯里兰卡 UTC+5:30、澳大利亚达尔文 UTC+9:30
  - 计划列表每条航班按同样顺序一行展示
  - 出发地和目的地使用可搜索的地点选择器，支持城市、机场和国家
  - 可选择马尼拉、宿务、马累、帕劳科罗尔、东京、大阪等机场或目的地
  - 支持按城市、机场名、机场代码或国家搜索，搜索有防抖和结果数量限制
  - 各类预定信息，可勾选已完成
  - TODO LIST，可勾选完成
  - 各项费用与合计
- 数据保存方式：
  - 潜水日志、证书、潜水档案、潜水计划各自可以在保存页面选择「云存储」或「本地」
  - 每个分类会记住上次选择
  - 首页、证书页、计划列表会同时读取云端和本机数据
  - 本地证书照片通过 `FileSystemManager.saveFile` 持久化保存
  - 本地数据不上传、不跨设备，清理小程序数据会丢失
  - 意见反馈固定使用云存储
- 意见反馈：
  - 首页底部入口
  - 支持文字和最多 3 张图片
  - 图片始终上传到云存储，文字、图片和联系方式写入 `user_feedback`
  - 可选填写微信号或邮箱，方便回复
- 数据按当前微信账号的 `_openid` 隔离

## 技术架构

```text
微信小程序
├─ wx.cloud.database()    dive_logs / dive_certificates / diver_profiles / dive_plans / user_feedback
├─ wx.setStorageSync      本地日志、证书、档案、计划
├─ FileSystemManager      本地证书照片持久化
├─ wx.cloud.uploadFile    潜水证照片、反馈图片
├─ wx.cloud.downloadFile  读取潜水证
└─ wx.cloud.deleteFile    删除旧照片
```

当前云环境：

```text
cloud1-d6g4d7apoc8f9db91
```

不需要：

- MySQL
- TDSQL-C
- 自建服务器
- 域名 / ICP 备案
- `callContainer`
- request / uploadFile / downloadFile 合法域名

小程序备案仍然是发布要求，和数据库无关。

## 页面

| 页面 | 说明 |
| --- | --- |
| `pages/index/index` | 水肺 / 自由潜 Tab、统计、最近一次、按月记录 |
| `pages/log-edit/log-edit` | 新增 / 编辑水肺或自由潜记录 |
| `pages/log-detail/log-detail` | 查看、编辑、删除记录 |
| `pages/certificate/certificate` | 多张潜水证照片、云存储、下载到相册 |
| `pages/profile/profile` | 潜水员档案、装备、潜店资料、补充信息、导出 |
| `pages/plan/plan` | 新建 / 编辑单条潜水计划、往返时间、潜店、费用 |
| `pages/plan-list/plan-list` | 多条潜水计划列表、下一次计划标记 |
| `pages/shop-form/shop-form` | 潜店表格文字识别、档案匹配、生成填写结果 |
| `pages/feedback/feedback` | 意见反馈，支持文字、图片和可选联系方式 |

## 云数据库集合

在 CloudBase 控制台「文档型数据库」中创建：

```text
dive_logs
dive_certificates
diver_profiles
dive_plans
user_feedback
```

现有截图里的 `godiving` 集合可以保留，本项目不使用。

### `dive_logs`

```text
diveType       string    scuba | freedive
location       string    主要地点；水肺取第一个潜点
diveSites      array     [{ name, time }]；水肺潜点信息列表，自由潜为空
diveDate       string    YYYY-MM-DD
diveEndDate    string    YYYY-MM-DD；水肺结束日期，默认等于开始日期
startTime      string    HH:mm；水肺取第一个潜点的时间
diveTime       string    用于排序，YYYY-MM-DD HH:mm:ss
bottleCount    number    水肺瓶数；默认天数的 3 倍；自由潜为 0
maxDepth         number    自由潜最大深度（米）；水肺为 0
diveCount        number    自由潜本次下潜次数；水肺为 1
longestDiveTime  number    自由潜单次最长时间（秒）；水肺为 0
underwaterTime   number    自由潜水下时间（秒，可选）；水肺为 0
waterType        string    水体类型：海水/淡水/泳池/其他
waterTemp        number    水温（°C，可选）；自由潜为 0
breathHold       number    旧字段，仅用于兼容旧记录
notes          string    潜水手记
_openid        string    微信自动写入
createdAt      date      db.serverDate()
updatedAt      date      db.serverDate()
```

`diveTime` 保留给旧记录兼容和列表排序，界面上以 `diveDate`、`diveEndDate`、`startTime` 为准。

旧版本只有 `diveTime` 的记录会自动按水肺记录显示。

### `dive_certificates`

一张照片一条文档，因此支持多张证书。

```text
fileId         string   云存储 fileID
mimeType       string   image/jpeg / image/png / image/webp
fileSize       number   字节数
originalName   string   原始文件名
createdAt      date     db.serverDate()
_openid        string   微信自动写入
```

证书页按 `createdAt` 倒序显示，最多加载 20 张。上传时一次可以选择多张，最多保留 20 张。

旧的单张证书方案使用过 `dive_profiles` 集合。打开新的证书页时会自动迁移：

1. 读取 `dive_profiles` 里的 `certificateFileId`
2. 检查 `dive_certificates` 是否已有相同 fileId
3. 没有则新增一条文档
4. 清空旧 `dive_profiles` 的证书字段

迁移只复制 fileID 元数据，不移动云存储文件，也不会重复添加。

如果自动迁移没有生效，通常是旧集合权限不是 `PRIVATE` 或集合不存在。可以在控制台手动复制：

```text
dive_profiles.certificateFileId
  → dive_certificates.fileId

mimeType: "image/jpeg"
fileSize: 0
originalName: "legacy-certificate"
```

### `diver_profiles`

每个微信账号一条潜水员档案。

```text
passportName      string   护照姓名
pinyin            string   拼音
hotel             string   酒店
roomNumber        string   房间号
heightCm          number   身高 cm
weightKg          number   体重 kg
isMyopic          boolean  是否近视
myopiaDegree      string   近视度数
footSize          number   脚码
weightBeltKg      number   配重 kg
diverLevel          string   潜水员等级
certificationNumber string   潜水证书号
diveBottles         number   潜水瓶数
lastDiveDate        string   上次潜水日期
lastDiveLocation    string   上次潜水地点
flightInfo          string   航班信息
itinerary           string   行程项目
equipment           object   装备详情：面镜/呼吸管/脚蹼/湿衣/BCD/调节器/电脑表/潜水靴/其他
equipmentMeta       object   每件装备的 { owned, carry, configured }
rentalNeeded        boolean  根据 equipmentMeta 自动生成
rentalEquipment     string   根据 equipmentMeta 自动生成的租赁清单
customFields        array    补充信息 [{ label, value }]
createdAt         date
updatedAt         date
_openid           string
```

### `dive_plans`

每个微信账号可以保存多条潜水计划，按出发日期排序；计划列表会标记最近一条未结束的计划。

```text
destination   string   目的地
departDate    string   去程日期
departTime    string   去程时间
returnDate    string   返程日期
returnTime    string   返程时间
shop          string   潜店
flights       array    [{ airline, flightNo, date, time, arrivalDate, arrivalTime, from, to, duration, location }]
                      duration 由 date/time/arrivalDate/arrivalTime 自动计算
                      from/to 为选择器写入的地点文本，location 为兼容汇总
flightInfo    string   旧版航班文本，仅用于兼容旧计划
bookings      array    [{ name, detail, done }]
todos         array    [{ text, done }]
costs         array    [{ name, amount }]
totalCost     number   费用合计
createdAt     date
updatedAt     date
_openid       string
```

### `user_feedback`

```text
content   string   反馈文字
images    array    云存储 fileID 数组，最多 3 张
contact   string   可选联系方式（微信号 / 邮箱）
status    string   new
createdAt date
_openid   string
```

## 潜店表格识别

入口在潜水档案页的「识别潜店表格并填写」。

处理流程：

1. 从微信聊天、邮件或潜店表格里复制文字
2. 粘贴到识别页，或点「读取剪贴板」
3. 按常见字段别名匹配潜水档案
4. 同时匹配档案里的 `customFields` 补充信息
5. 在潜店原文的冒号后填入档案值，保留标题、说明、编号和空行
6. 复制到剪贴板，或导出为文本文件转发

导出格式示例：

```text
名字（拼音字母或英文名： ZHANG SAN
最高潜水证书等级： AOW
证书号: ABC123
总潜水瓶数： 86
上一次潜水时间： 2026-11-18

需不需要租用装备： Yes
如需要请填写以下详细（❗Yes/No并提供尺码）：
1⃣BCD租用: M
2⃣调节器： Yes
3⃣潜水靴: 42
4⃣脚蹼： M
5⃣面镜： Yes
6⃣潜水衣: L
7⃣配重: 4 kg
⚠如有不清楚尺寸的可以填写Yes or No然后备注身高体重
```

原行冒号后如果是 `(XS,S,M,L,XL)` 这类选项，会用实际值替换；缺失项写 `未填写`。

如果潜店发来的是图片，可以长按图片使用微信「提取文字」，复制后再粘贴。整个识别过程只处理文字，不上传照片。

内置匹配字段包括：

```text
护照姓名 / 拼音 / 酒店 / 房间号 / 身高 / 体重 /
近视度数 / 脚码 / 配重重量 / 潜水员等级 / 证书号 /
潜水瓶数 / 上次潜水日期 / 上次潜水地点 /
航班信息 / 行程项目 /
装备的有无 / 本次携带 / 租赁需求 /
BCD / 调节器 / 潜水靴 / 脚蹼 / 面镜 / 潜水衣
```

已适配的潜店写法包括：

```text
名字（拼音字母或英文名
最高潜水证书等级
证书号
总潜水瓶数
上一次潜水时间
需不需要租用装备
BCD租用 / 调节器 / 潜水靴 / 脚蹼 / 面镜 / 潜水衣 / 配重
航班信息（hx/hb/kr 往返帕劳）
护照姓名/拼音
酒店-房间号
行程项目
需要租赁哪些装备
潜水瓶数经验
上次潜水时间 last time dive
姓名拼音同潜水证 Name
自带装备 Own
```

识别到「如需要请填写以下详细」后会进入租赁明细模式，后续 BCD、调节器、潜水靴、脚蹼、面镜、潜水衣会读取统一装备列表里的详情；条件是装备被明确设为“无”。识别到「如有不清楚尺寸」或备注行后退出该模式。

装备统一在「装备」区域维护，每件都有：

```text
有 / 无
本次是否携带
品牌、型号或尺码
```

装备设为“无”后会自动进入租赁清单，同时“携带”强制为否且不可打开。未设置过的装备不会自动算作租赁。

潜店表格里的“配重”行使用 `weightBeltKg`（配重重量），不再单独维护租赁配重。

「需不需要租用装备」输出 Yes/No；「需要租赁哪些装备」输出自动生成的租赁清单。

导出潜店信息时，「已有装备」只输出装备类别，例如：

```text
已有装备：面镜、脚蹼、BCD、电脑表
```

普通装备只输出类别，不输出品牌、型号、尺码或备注；「其他装备」会附带具体内容，例如：

```text
已有装备：面镜、脚蹼、其他装备（手电、象拔、相机）
```

没有装备时输出 `无`。具体装备信息仍保存在档案里。

如果潜店只发来图片：

1. 长按潜店表格图片
2. 选择「提取文字」
3. 复制文字
4. 回到页面点「读取剪贴板」

## 数据保存方式

每个保存页面顶部有「云存储 / 本地」选择：

- 潜水日志：新增时选择；编辑已有记录时沿用原保存位置
- 潜水证书：新上传照片时选择
- 潜水档案：切换后自动保存到对应位置
- 潜水计划：新建时选择；编辑已有计划时沿用原保存位置

选择会按分类记忆，分类之间互不影响。

本地数据保存在：

```text
local_dive_logs
local_dive_certificates
local_dive_plans
local_diver_profile
```

本地证书照片会用 `wx.getFileSystemManager().saveFile` 保存为持久文件。

注意：

- 本地数据不会上传，也不会跨设备同步
- 清理微信小程序缓存可能删除本地数据
- 首页、证书页和计划列表会合并显示云端与本地内容
- 意见反馈始终上传云存储

## 集合权限

创建集合时选择：

```text
读取和修改本人数据[PRIVATE]
```

不要选 `READONLY` 或 `ADMINWRITE`。

`dive_logs`、`dive_certificates`、`diver_profiles`、`dive_plans`、`user_feedback` 都设置为 `PRIVATE`，云开发会根据 `_openid` 自动隔离每个微信账号的数据。

云存储权限也设置为仅创建者可读写。

## 首页展示规则

### 水肺 Tab

- 主数字：累计瓶数
- 潜水次数
- 探索地点
- 今年下潜
- 最近一次潜水
- 记录卡片显示：地点、日期或日期范围、可选时间、瓶数
- 列表支持两种排列：
  - **按时间**：按月份分组，新的在前
  - **按地点**：同一地点聚成一组，地点组按最近一次潜水时间倒序，组内仍按时间倒序

### 自由潜 Tab

- 主数字：历史最大深度
- 单次最长
- 自由潜次数（按每条记录的潜水次数累加）
- 今年下潜
- 最近一次潜水
- 记录卡片显示：地点、日期、最大深度、水下时间、单次最长时间、潜水次数、水体类型
- 支持按时间、按地点排序

「最近一次潜水」按结束日期优先计算，所以水肺多日行程会取结束日期。

## 导出

- 首页底部「导出潜水记录」：全部潜水记录按时间升序导出为文本，每行「时间 地点 N潜」，末尾输出总潜数
- 计划列表「选择导出」：先勾选一份或多份计划，再导出为文本文件
- 导出优先通过微信转发文件，不支持时自动复制到剪贴板

## 潜水证照片

- 支持一次选择多张照片上传
- 最多保留 20 张，单张限制 8MB
- 缩略图从云存储下载到本地临时路径显示
- 每张支持查看、下载到相册、删除
- 多张时支持“下载全部照片”

下载使用 `wx.saveImageToPhotosAlbum`。第一次下载时微信会请求相册写入权限；如果拒绝，页面会提供“去设置”入口。

正式发布前要在小程序后台的「用户隐私保护指引」中声明相册/摄像头用途，否则选择照片或保存到相册可能失败。



## 初始化

### 1. 创建集合

打开 CloudBase 控制台：

```text
https://tcb.cloud.tencent.com/dev?envId=cloud1-d6g4d7apoc8f9db91
```

左侧进入「文档型数据库」，创建 `dive_logs`、`dive_certificates`、`diver_profiles`、`dive_plans`、`user_feedback`。

### 2. 设置权限

五个集合的「权限设置」都选择：

```text
读取和修改本人数据[PRIVATE]
```

### 3. 云存储

左侧「云存储」确认已开通，权限设置为仅创建者可读写。

直接访问云存储 CDN 域名出现 `403 CDN_SIGNATURE_MISSING` 是正常的，不要把这个域名填到任何配置。

### 4. 编译

微信开发者工具导入项目根目录：

```text
D:\lxl_2026\DiveLogMiniProgram
```

AppID：

```text
wx82834cc4bbe21847
```

编译后即可新增水肺 / 自由潜记录、填写潜水档案，并保存多条潜水计划。

### 5. 体验版 / 正式版

1. 上传代码
2. 微信公众平台设为体验版
3. 手机测试
4. 小程序备案完成后提交审核发布

发布前在小程序后台配置「用户隐私保护指引」，声明相册/摄像头用途，否则上传潜水证可能被拦截。

## 统计实现

首页一次拉取当前账号的记录（每页 20 条，自动翻页），在客户端计算：

```text
水肺:
  totalBottles = SUM(scuba.bottleCount)
  totalDives   = scuba 记录数
  totalLocations = 不同 location 数
  yearDives   = diveDate 年份等于当前年的记录数

自由潜:
  maxDepth        = MAX(freedive.maxDepth)
  longestDiveTime = MAX(freedive.longestDiveTime)
  totalDives      = SUM(freedive.diveCount)
  yearDives       = SUM(当年记录.freedive.diveCount)
```

个人日志默认最多拉取 2000 条。超过这个量级建议改为云函数聚合并分页。

## 目录结构

```text
DiveLogMiniProgram/
├─ miniprogram/
│  ├─ app.js                 云开发初始化
│  ├─ app.json
│  ├─ config.js              环境 ID、集合名、分页参数
│  ├─ utils/
│  │  ├─ format.js           日期范围、深度、潜水时长、分组
│  │  └─ stats.js            水肺 / 自由潜统计
│  └─ pages/
│     ├─ index/              首页：水肺 / 自由潜
│     ├─ log-edit/           动态表单
│     ├─ log-detail/         详情
│     ├─ certificate/        多张潜水证
│     ├─ profile/            潜水档案、装备、补充信息、导出
│     ├─ plan/               新建/编辑潜水计划
│     ├─ plan-list/          多条潜水计划列表
│     └─ shop-form/          潜店表格识别与智能填写
├─ project.config.json
├─ server/                   旧版 MySQL 后端，不再使用
└─ legacy-mysql/             旧版部署脚本和文档，仅作备份
```

`server/` 和 `legacy-mysql/` 不参与当前小程序运行，可以稍后删除。

## 常见问题

### 云数据库集合不存在

创建 `dive_logs`、`dive_certificates`、`diver_profiles`、`dive_plans`、`user_feedback`。

### 没有云数据库权限

五个集合都改成 `读取和修改本人数据[PRIVATE]`。

### 潜水档案无法读取

确认 `diver_profiles` 集合已创建，权限为 `PRIVATE`。

### 导出潜水员信息失败

导出会优先调用 `wx.shareFileMessage` 生成文本文件转发到微信；如果当前环境不支持，会自动复制到剪贴板。真机测试时确认微信允许文件转发。

### 潜店问“需要租赁哪些装备”但显示成已有装备

在潜水档案的「装备」区域，把需要租的装备设为“无”。设为“无”后会自动进入租赁清单，携带开关会被禁用。识别页遇到“租赁”“租用”“rental”等词会使用租赁清单，不会使用已有装备。

### 如何适配新的潜店表格

自适应依赖三层：

1. 固定字段：姓名、身高、等级、证书号、瓶数、上次潜水、航班、行程、装备状态与详情等
2. 字段别名：同一个意思的不同写法，例如“总潜水瓶数 / 潜水瓶数经验 / dive log”
3. 补充信息：潜店问了固定字段之外的项目时，在档案的“补充信息”里添加同名 label

识别时只输出这家潜店表格里出现的字段，顺序按表格原文，不需要为每家潜店单独写导出模板。

### 某些潜店字段没有被识别

在潜水档案的「补充信息」里添加同名项目，例如“国籍”“邮箱”“紧急联系人”，再回到识别页重新匹配。

### 下一次潜水计划无法读取

确认 `dive_plans` 集合已创建，权限为 `PRIVATE`。

### 证书上传失败

确认 `dive_certificates` 集合已创建、权限为 `PRIVATE`，云存储已开通。

### 下载照片失败

确认手机允许小程序写入相册。被拒绝后可以点“去设置”重新授权。

### 证书最多显示 20 张

当前按 20 张设计，超过后需要分页或归档。个人使用一般足够。

### 水肺结束日期

结束日期始终显示，默认等于开始日期；不能早于开始日期，也不能晚于今天。

### 自由潜时间字段

- 水下时间：可选，可以留空
- 单次最长时间：可选，可以留空；填写时分钟和秒分开填写，总时长不超过 60 分钟
- 两者都填写时，水下时间不能短于单次最长时间
- 潜水次数：1–99

秒数范围均为 0–59。水体类型可选：海水、淡水、泳池、其他。

### 真机数据为空

确认手机和开发者工具登录的是同一个微信账号，数据按 `_openid` 隔离。
