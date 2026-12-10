# 潜水日志 · Dive Log

一个记录潜水地点、时间、瓶数与累计瓶数的微信小程序。首页右上角的 **我的潜水证** badge 可打开证书页，查看保存在 MySQL 中的潜水证照片。

- 小程序名称 / 导航标题：**潜水日志**
- 核心数据：潜水地点、下潜时间、本次瓶数、累计总瓶数
- 潜水证：本地开发可存 MySQL `MEDIUMBLOB`；体验版/正式版存微信云存储，MySQL 保存 `cloud_file_id`
- 技术栈：微信小程序原生 WXML/WXSS/JS + Node.js/Express + MySQL + 微信云托管

## 页面

| 页面 | 说明 |
| --- | --- |
| 首页 `pages/index/index` | 深海风格统计头部、累计瓶数、潜水次数、探索地点、按月分组的潜水记录、固定「记录新潜水」按钮、**我的潜水证** badge |
| 记录页 `pages/log-edit/log-edit` | 新增 / 编辑地点、日期、时间、本次瓶数、潜水手记，实时校验 |
| 详情页 `pages/log-detail/log-detail` | 查看单次记录、编辑、删除 |
| 证书页 `pages/certificate/certificate` | 查看、预览、上传、更换、移除潜水证照片 |

交互细节：

- 保存记录后返回首页，总瓶数由服务端 `SUM(bottle_count)` 重新计算，不会因新增、编辑或删除而失真。
- 首页支持下拉刷新；没有数据时显示下潜主题空状态。
- 证书上传前会在小程序端压缩到 80% 质量，服务端限制 8MB，本地模式会校验文件头是否为真实 JPG/PNG/WebP。
- 体验版/正式版通过 `wx.cloud.callContainer` 调用后端，通过微信云存储保存照片，不受 100KB 请求体限制，也不需要配置服务器合法域名。

## 目录结构

```text
DiveLogMiniProgram/
├─ miniprogram/                 微信小程序
│  ├─ app.js / app.json / app.wxss
│  ├─ config.js                 后端地址与本地登录开关
│  ├─ utils/                    登录、请求、日期格式化
│  └─ pages/                    首页、记录、详情、证书
├─ server/                      Node.js API
│  ├─ src/                      Express 路由、鉴权、校验、MySQL 连接
│  ├─ sql/schema.sql            建库建表脚本
│  ├─ tests/                    校验测试与模拟 MySQL 接口冒烟测试
│  └─ .env.example              环境变量示例
├─ setup-db.bat                 Windows 一键导入数据库（本机 MySQL）
├─ start-server.bat             Windows 一键启动后端
├─ deploy/                      公网 HTTPS 部署（Docker + Caddy）
├─ docker-compose.yml           可选：一键启动本地 MySQL 8
└─ project.config.json          微信开发者工具项目配置
```

## 数据表设计

### `dive_logs`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | BIGINT | 主键 |
| `user_id` | BIGINT | 所属微信用户 |
| `location` | VARCHAR(120) | 潜水地点 |
| `dive_time` | DATETIME | 当地下潜时间 |
| `bottle_count` | TINYINT | 本次瓶数 |
| `notes` | VARCHAR(500) | 潜水手记 |

**总瓶数不单独存字段**，首页通过 `SUM(bottle_count)` 实时汇总。这样编辑瓶数或删除记录后，总瓶数一定同步。

### `dive_certificates`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `user_id` | BIGINT | 一个用户一张证书（唯一索引） |
| `image_data` | MEDIUMBLOB NULL | 本地开发的照片二进制；云存储模式为 NULL |
| `mime_type` | VARCHAR(80) | JPG / PNG / WebP |
| `file_size` | INT | 字节数 |
| `cloud_file_id` | VARCHAR(512) | 微信云存储 fileID；正式环境使用 |
| `updated_at` | TIMESTAMP | 最近更新时间 |

### `users`

微信 `openid` 唯一，首次登录自动创建；开发模式使用 `dev:demo-diver` 测试账号。

## 快速启动

### 1. 准备 MySQL

**方式 A：Docker（推荐）**

```bash
docker compose up -d mysql
```

首次创建数据卷时会自动执行 `server/sql/schema.sql`。数据库连接信息：

```text
host: 127.0.0.1
port: 3306
database: dive_log
user: dive_app
password: DiveLog_2026@App
```

> 如果数据卷已存在，初始化脚本不会再次执行，需要手动导入 `server/sql/schema.sql`。  
> 如果本机 3306 端口已有 MySQL，请把 `docker-compose.yml` 的端口映射改成 `3307:3306`，并在 `server/.env` 设置 `DB_PORT=3307`。

**方式 B：本机 MySQL（Windows）**

当前电脑新安装的是 **MySQL 26.10，端口 3307**，客户端路径：

```text
C:\Program Files\MySQL\MySQL Server 26.10\bin\mysql.exe
```

最简单的方法：双击项目根目录的 [setup-db.bat](setup-db.bat)，按提示输入两次 root 密码。脚本会自动导入表结构并创建 `dive_app` 账号。

也可以手动执行：

```bat
cd /d D:\lxl_2026\DiveLogMiniProgram

"C:\Program Files\MySQL\MySQL Server 26.10\bin\mysql.exe" -h 127.0.0.1 -P 3307 --default-character-set=utf8mb4 -u root -p < server\sql\schema.sql
"C:\Program Files\MySQL\MySQL Server 26.10\bin\mysql.exe" -h 127.0.0.1 -P 3307 --default-character-set=utf8mb4 -u root -p < server\sql\create-local-user.sql
```

执行时会提示输入 root 密码。第二条命令创建小程序使用的 `dive_app` 账号，并授予 `dive_log` 数据库权限。应用账号密码已写入 `server/.env`（当前为 `DiveLog_2026@App`），不需要手动输入。

> 本项目的 `server/.env` 已按本机端口 `3307` 配置。如果你使用别的端口，同步修改 `server/.env` 的 `DB_PORT`。  
> 上面的 `<` 输入重定向请在 **命令提示符 cmd** 中执行。如果习惯用 PowerShell，先输入 `cmd` 进入命令提示符，再执行。

如果提示 `'mysql' 不是内部或外部命令`，是因为 MySQL 的 `bin` 目录没有加入 PATH，使用上面的完整路径即可。也可以只在当前 cmd 窗口中临时加入 PATH：

```bat
set "PATH=%PATH%;C:\Program Files\MySQL\MySQL Server 26.10\bin"
mysql -h 127.0.0.1 -P 3307 --default-character-set=utf8mb4 -u root -p < server\sql\schema.sql
mysql -h 127.0.0.1 -P 3307 --default-character-set=utf8mb4 -u root -p < server\sql\create-local-user.sql
```

如果 MySQL 安装路径不同，用下面的命令查找：

```bat
dir "C:\Program Files\MySQL" /s /b mysql.exe
```

照片存在 MySQL 中，请确认 `max_allowed_packet` 至少为 `16M`：

```ini
[mysqld]
max_allowed_packet=16M
```

修改后重启 MySQL。

### 2. 启动后端

需要 MySQL 8.0.20+（本机 MySQL 26.10 可用）和 Node.js 12.13 或更高版本。

本工作区已经生成 `server/.env`（`DB_PORT=3307`），不要再用示例文件覆盖它。首次在新环境部署时才需要创建：

```bat
cd /d D:\lxl_2026\DiveLogMiniProgram\server
if not exist .env copy .env.example .env
npm install
npm test
npm start
```

如果新复制了 `.env`，记得把 `DB_PORT` 改成实际端口：本机是 `3307`，Docker 示例是 `3306`。

也可以直接双击项目根目录的 [start-server.bat](start-server.bat) 启动后端。

默认地址：`http://127.0.0.1:3000`  
健康检查：`http://127.0.0.1:3000/api/health`，返回 `database: "up"` 即 MySQL 已连通。

如果 3000 端口被占用，在 `server/.env` 中修改：

```ini
PORT=3010
```

并同步修改 `miniprogram/config.js` 的 `apiBaseUrl`。

### 3. 打开小程序

1. 用微信开发者工具导入项目根目录 `DiveLogMiniProgram`。
2. 在项目设置中填入自己的小程序 AppID；仅本地预览也可以先用测试号。
3. 打开「详情 → 本地设置 → 不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书」。
4. 确认 `miniprogram/config.js`：

```js
// 开发者工具自动使用 http://127.0.0.1:3000
// 真机自动使用下面的局域网地址
lanApiBaseUrl: 'http://10.0.56.29:3000'
```

5. 编译后即可记录潜水、上传潜水证照片。

### 4. 真机调试

手机上的 `127.0.0.1` 指的是手机自己，不能用它访问电脑；真机预览默认还会校验合法域名。请：

1. 手机和电脑连接同一个 Wi-Fi，关闭手机的 VPN/代理；
2. 确认 [config.js](miniprogram/config.js) 的 `lanApiBaseUrl` 是电脑当前局域网 IP（当前是 `http://10.0.56.29:3000`）；
3. 在后端 `.env` 设置 `PUBLIC_BASE_URL=http://10.0.56.29:3000`，然后重启后端，否则证书图片 URL 会指向手机自己；
4. 在手机上打开调试模式：小程序右上角 `...` → 打开调试；或者直接使用开发者工具的「真机调试」而不是「预览」；
5. 如果手机浏览器都打不开 `http://10.0.56.29:3000/api/health`，用管理员 cmd 放行端口：

```bat
netsh advfirewall firewall add rule name="DiveLog API 3000" dir=in action=allow protocol=TCP localport=3000
```

6. 正式发布时必须使用 HTTPS 域名，并在小程序后台配置 request / uploadFile / downloadFile 合法域名。

## 手机不在局域网时怎么用

局域网 IP `10.0.56.29` 只在同一 Wi-Fi 下有效，手机用 5G 或其他网络访问不到。要随时随地使用，必须把后端部署到公网 HTTPS 地址。

### 当前采用：微信云托管 + 云存储（不需要域名）

当前环境：

```text
环境 ID：cloud1-d6g4d7apoc8f9db91
服务名：godiving
默认域名：https://godiving-355417-6-1542676635.sh.run.tcloudbase.com
```

小程序体验版/正式版不再使用 `wx.request`，而是通过 `wx.cloud.callContainer` 调用云托管服务，因此：

- 不需要配置服务器合法域名
- 不需要域名备案
- 照片存入微信云存储，MySQL 只保存 fileID
- `callContainer` 请求体限制约 100KB，所以照片不能走这个接口

需要完成以下配置。当前默认域名访问 `/api/health` 还是 404，说明后端尚未部署。

#### 1. 创建云托管 MySQL

在微信云托管控制台进入当前环境的 **MySQL**，创建数据库实例，记录：

```text
内网地址
端口
用户名
密码
数据库名
```

然后执行 [schema.sql](server/sql/schema.sql)。可以在 MySQL 控制台的 SQL 窗口直接粘贴执行，也可以开启外网地址后用本地客户端执行。如果控制台账号没有 `CREATE DATABASE` 权限，先手动创建 `dive_log` 数据库，再执行建表部分。

如果使用本机已有的数据库，先执行一次迁移：

```bat
"C:\Program Files\MySQL\MySQL Server 26.10\bin\mysql.exe" -h 127.0.0.1 -P 3307 -u root -p dive_log < server\sql\migrations\20261202_cloud_storage.sql
```

#### 2. 开通云存储

确认 `cloud1-d6g4d7apoc8f9db91` 环境已开通云存储，并且当前小程序 AppID（`wx82834cc4bbe21847`）与该环境关联。小程序会用 `wx.cloud.uploadFile` 上传潜水证照片。

云存储的 CDN 域名通常是：

```text
https://cloud1-d6g4d7apoc8f9db91.storage.tcloudbase.com
```

直接访问它会返回 `403 CDN_SIGNATURE_MISSING`，这是正常的：该域名需要签名 URL，不能当作公开图片服务器。不要把它填进 `PUBLIC_BASE_URL` 或小程序合法域名。小程序通过 fileID 调用 `wx.cloud.uploadFile` / `wx.cloud.downloadFile`，SDK 会自动处理签名。

#### 3. 部署后端

在微信云托管控制台进入服务 `godiving`，部署新版本，代码目录选择或上传：

```text
D:\lxl_2026\DiveLogMiniProgram\server
```

项目中的 [server/Dockerfile](server/Dockerfile) 会构建 Node 服务。设置容器端口为 `80`，健康检查路径：

```text
/api/health
```

环境变量参考 [deploy/cloudbase.env.example](deploy/cloudbase.env.example)，必须填写：

```ini
NODE_ENV=production
PORT=80
DB_HOST=云托管 MySQL 内网地址
DB_PORT=3306
DB_USER=数据库用户名
DB_PASSWORD=数据库密码
DB_NAME=dive_log
JWT_SECRET=至少32位随机字符串
PUBLIC_BASE_URL=https://godiving-355417-6-1542676635.sh.run.tcloudbase.com
CLOUD_ENV_ID=cloud1-d6g4d7apoc8f9db91
WX_APPID=wx82834cc4bbe21847
WX_SECRET=小程序 AppSecret
ALLOW_DEV_LOGIN=false
```

部署完成后访问：

```text
https://godiving-355417-6-1542676635.sh.run.tcloudbase.com/api/health
```

应返回：

```json
{"ok":true,"database":"up"}
```

#### 4. 小程序测试

当前 [config.js](miniprogram/config.js) 已配置：

```js
cloudEnv: 'cloud1-d6g4d7apoc8f9db91',
cloudService: 'godiving'
```

体验版和正式版会自动启用 `useCloudContainer`。

开发者工具仍使用本地 `127.0.0.1`；上传为体验版后会自动使用 `callContainer`。

1. 在开发者工具上传代码。
2. 在微信公众平台把版本设为体验版。
3. 手机打开体验版测试新增记录、上传潜水证、查看证书。
4. 不需要配置 request 合法域名。

> 开发者工具里的「预览」仍按开发版处理，会使用局域网地址；要验证 `callContainer`，必须使用**体验版**或正式版。

#### 5. 云存储权限

建议在云开发控制台把云存储权限设置为仅创建者可读写。小程序只能下载自己上传的证书；后端只保存 fileID。

### 备选方案：自建云服务器

需要准备：

- 一台云服务器（腾讯云/阿里云等，2 核 2G 起；2 核 4G 更稳）
- 一个域名，例如 `api.example.com`
- 中国大陆服务器需要完成域名 ICP 备案；微信小程序服务器域名通常也要求备案
- 服务器安全组放行 `80`、`443`

腾讯云轻量应用服务器购买建议：

- 镜像选择「基于操作系统镜像」→ **Ubuntu 24.04 LTS**（没有 24.04 时 22.04 也可以）
- 不要选 Windows Server；CentOS 已停止维护，不建议新装
- 配置至少 2 核 2G，磁盘 60GB 左右
- 没有已备案域名时，不要为了这个项目购买服务器：正式版仍然无法使用局域网 IP，必须先解决域名和备案

项目已经提供生产部署文件：

- [deploy/docker-compose.prod.yml](deploy/docker-compose.prod.yml)
- [deploy/Caddyfile](deploy/Caddyfile)
- [deploy/.env.production.example](deploy/.env.production.example)
- [server/Dockerfile](server/Dockerfile)

部署步骤：

1. 域名 DNS 添加 A 记录，指向服务器公网 IP，例如 `api.example.com → 1.2.3.4`。
2. 在服务器安装 Docker 和 Docker Compose，上传整个项目。
3. 进入 `deploy` 目录，复制并填写生产配置：

```bash
cd deploy
cp .env.production.example .env
nano .env
```

4. 至少修改这些值：

```ini
DOMAIN=api.example.com
MYSQL_ROOT_PASSWORD=强随机密码
DB_PASSWORD=强随机应用密码
JWT_SECRET=至少32位随机字符串
WX_APPID=你的小程序AppID
WX_SECRET=你的小程序AppSecret
```

`JWT_SECRET` 可以用下面的命令生成：

```bash
openssl rand -hex 32
```

5. 启动：

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml logs -f api
```

6. 验证公网 HTTPS：

```text
https://api.example.com/api/health
```

应返回：

```json
{"ok":true,"service":"dive-log-api","database":"up"}
```

7. 在微信公众平台配置服务器域名：

```text
开发管理 → 开发设置 → 服务器域名
request 合法域名:      https://api.example.com
uploadFile 合法域名:   https://api.example.com
downloadFile 合法域名: https://api.example.com
```

8. 修改小程序 [config.js](miniprogram/config.js)：

```js
var productionApiBaseUrl = 'https://api.example.com';
```

体验版和正式版会自动使用这个地址，并自动关闭开发登录，改为 `wx.login` 换取 openid。

9. 在开发者工具上传代码，设为体验版，用微信扫码测试。确认无误后再提交审核发布。

`Caddy` 会自动申请和续期 HTTPS 证书，MySQL 数据保存在 Docker 卷 `mysql_data` 中。生产环境不要暴露 MySQL 端口，也不要打开 `ALLOW_DEV_LOGIN`。如果之后需要迁移本地数据，先备份本地 `dive_log`，再按实际表结构导入服务器，照片 BLOB 会随 `dive_certificates` 一起迁移。

### 方案二：内网穿透（只适合临时测试）

如果暂时没有服务器，可以用 cpolar、花生壳、Cloudflare Tunnel 等工具，把电脑的 3000 端口映射成一个公网 HTTPS 地址。

例如 Cloudflare Tunnel 临时地址：

```bash
cloudflared tunnel --url http://127.0.0.1:3000
```

然后：

1. 把 `miniprogram/config.js` 的 `lanApiBaseUrl` 临时改成隧道 HTTPS 地址；
2. 把 `server/.env` 的 `PUBLIC_BASE_URL` 改成同一个地址；
3. 重启后端，重新编译并预览；
4. 手机需要打开调试模式。

这种方式要求电脑一直开机、隧道一直运行，而且开发登录处于开放状态，不适合正式使用，只建议临时验证。

## 上线前检查

- [ ] 在微信公众平台把小程序名称设置为「潜水日志」（小程序对外名称由平台配置，代码里的标题和首页品牌文案已同步）。
- [ ] 后端设置 `NODE_ENV=production`。
- [ ] 后端设置 `ALLOW_DEV_LOGIN=false`，否则任何人都能用测试账号访问。
- [ ] 后端设置足够的随机 `JWT_SECRET`。
- [ ] 配置 `WX_APPID`、`WX_SECRET`，使用真正的 `wx.login` 换取 openid。
- [ ] 微信云托管环境已关联当前小程序 AppID，云存储已开通。
- [ ] 云托管服务端口为 `80`，环境变量 `CLOUD_ENV_ID`、`DB_*`、`JWT_SECRET`、`WX_APPID`、`WX_SECRET`、`PUBLIC_BASE_URL` 已配置。
- [ ] 云托管 MySQL 已导入最新 [schema.sql](server/sql/schema.sql)，已有库执行过 [迁移脚本](server/sql/migrations/20261202_cloud_storage.sql)。
- [ ] 体验版已验证 `wx.cloud.callContainer`、云存储上传、云存储读取与删除。
- [ ] 使用 callContainer 时不需要配置 request/uploadFile/downloadFile 服务器域名；如果改用自定义域名 + `wx.request`，才需要配置合法域名和 ICP 备案。
- [ ] 小程序后台配置「用户隐私保护指引」，声明相册/摄像头用途（上传潜水证照片需要）。
- [ ] MySQL 只给后端账号 `dive_log.*` 的最小权限；记录备份时同时备份 MySQL 和云存储。
- [ ] 依赖说明：为了让本机 Node 12 也能运行，`mysql2` 锁定在 `3.2.0`。生产环境推荐 Node 18+，并升级到当前最新稳定版 `mysql2`（新版包含 SQL 转义相关安全修复），升级后重新执行 `npm test`。

## API

所有 `/api/dive-logs` 与 `/api/certificate` 接口都需要：

```http
Authorization: Bearer <token>
```

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/auth/login` | `{ code }` 换取 token；开发模式传 `dev:demo-diver` |
| GET | `/api/health` | 服务与 MySQL 健康检查 |
| GET | `/api/dive-logs?page=1&pageSize=50` | 分页列表，按下潜时间倒序 |
| GET | `/api/dive-logs/stats` | 总瓶数、总次数、地点数、今年下潜数 |
| GET | `/api/dive-logs/:id` | 单条记录 |
| POST | `/api/dive-logs` | 新增：`{ location, diveTime, bottleCount, notes }` |
| PUT | `/api/dive-logs/:id` | 编辑 |
| DELETE | `/api/dive-logs/:id` | 删除 |
| GET | `/api/certificate` | 证书元数据：云存储返回 `storage/fileId`，本地返回 `imageUrl` |
| POST | `/api/certificate/cloud` | 正式版保存云存储 `{ fileId, mimeType, fileSize, originalName }` |
| POST | `/api/certificate` | 本地开发 `multipart/form-data`，字段名 `photo` |
| GET | `/api/certificate/photo?token=...` | 本地开发读取 BLOB 图片 |
| DELETE | `/api/certificate` | 移除证书，并返回需要清理的云存储 `fileId` |

`diveTime` 使用 `YYYY-MM-DD HH:mm` 或 `YYYY-MM-DD HH:mm:ss`，按用户当地墙钟时间保存，不做时区换算。

## 测试

```bash
cd server
npm test
```

包含：

- `tests/check.js`：时间、地点、瓶数等输入校验，JWT 签发/篡改校验，JSON 配置检查。
- `tests/api-check.js`：用内存数据替代 MySQL，启动真实 Express 服务，验证登录鉴权、日志 CRUD、累计瓶数、本地证书 BLOB、云存储证书 fileID、读取/删除和 401 分支。

## 已知边界

- 证书照片按账号只保留一张，重新上传即覆盖旧图；如需证书正反面，可把 `dive_certificates` 扩展成多行并增加 `side` 字段。
- 本地开发把照片存 MySQL BLOB；体验版/正式版存微信云存储，MySQL 只保存 `cloud_file_id` 和元数据。替换或删除证书时，小程序会清理旧云文件。
- 正式版通过 `callContainer` 调用，不需要服务器域名；如果以后改用自定义域名 + `wx.request`，才需要 HTTPS、ICP 备案和 request/uploadFile/downloadFile 合法域名。
- 云存储的 fileID 不是公开 URL，小程序通过 `wx.cloud.downloadFile` 下载后再显示和预览。
