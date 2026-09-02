# Cloudflare Worker 部署视频查询工具

这个工具会在你的电脑上读取配置，并直接调用 Cloudflare REST API 部署视频查询 Worker。

## 一、准备材料

开始前需要准备：

- Node.js 20 或更高版本：[下载 Node.js](https://nodejs.org/zh-cn/download)
- Cloudflare Account ID
- 具有 Workers Scripts 编辑权限的 Cloudflare API Token
- 已登录腾讯元宝网页版后取得的完整 Cookie

## 二、填写配置

项目中的 `config.yaml` 内容如下，直接编辑这个文件：

```yaml
cloudflare:
  accountId: "你的 Cloudflare Account ID"
  apiToken: "你的 Cloudflare API Token"
  sphWorkerName: "你的微信昵称拼音首字母"
  sphCookie: "你的腾讯元宝完整 Cookie"
```

配置说明：

- `accountId`：Cloudflare 账户的 32 位 Account ID，不是 Zone ID。
- `apiToken`：具有 Workers Scripts 编辑权限的 API Token。
- `sphWorkerName`：部署后的 Worker 名称，只能包含小写字母、数字和短横线，长度为 1–63 个字符，不能以短横线开头或结尾。
- `sphCookie`：腾讯元宝网页版请求中的完整 Cookie，只填写 Cookie 值，不要包含 `Cookie:` 前缀。

保存配置后，点击保存

## 三、部署方式1：一键启动

### macOS

双击：

```text
macOS-启动部署.command
```

如果系统不允许运行，在终端进入项目目录后执行一次：

```bash
chmod +x macOS-启动部署.command
```

然后重新双击。

### Windows

双击：

```text
Windows-启动部署.bat
```

![iShot_2026-08-16_21.24.40](./iShot_2026-08-16_21.24.40.png)

## 四、首次运行会发生什么

启动命令会依次完成：

1. 检查 Node.js 版本。
2. 自动执行 `npm ci` 安装 YAML 解析依赖。
3. 检查项目中的 `config.yaml`。
4. 配置尚未填写或格式无效时，使用系统文本编辑器打开 `config.yaml`。
5. 等待你填写并保存配置。
6. 读取 `worker.js`、`index.html` 和 `icon.png`，上传到 Cloudflare。
7. 输出部署后的网页地址和接口地址。

以后再次双击时，已有配置会被保留，并直接开始部署。

## 五、部署结果

成功后窗口会显示：

```text
网页地址：https://你的-worker.你的子域.workers.dev
接口地址：https://你的-worker.你的子域.workers.dev/api/fetch_video_profile
```

- 复制保存
- 网址地址：在浏览器打开网页地址使用
- 接口地址：自动化使用

![iShot_2026-08-16_21.22.58](./iShot_2026-08-16_21.22.58.png)

## 六、部署方式2：手动运行

如果command、bat命令无法使用，可以尝试在在终端执行：

```bash
# 进入文件夹
cd "/你的实际下载目录"
# 安装环境依赖
npm ci
# 系统文本编辑器打开，并填写 config.yaml
# 部署
npm run deploy
```

使用其他配置文件：

```bash
npm run deploy -- ./其他配置.yaml
```

运行测试：

```bash
npm test
```

测试使用模拟的 Cloudflare 响应，不会创建或修改真实 Worker。

## 七、常见问题

### 提示“未找到 Node.js”

安装 Node.js 20 或更高版本，关闭启动窗口后重新双击。

### 提示配置项未填写

确认 `config.yaml` 中已经替换全部“你的……”占位文字，并保存文件。

### 提示部署凭证无效或权限不足

检查 Account ID 是否属于当前账户，并确认 API Token 具有 Workers Scripts 编辑权限且尚未失效。

### 接口地址如何使用

接口地址是部署结果中的网页地址加上 `/api/fetch_video_profile`。它只接受 `POST` 请求，请求体为 JSON，其中 `url` 是完整的视频号分享链接。

macOS 或 Linux 示例：

```bash
curl -X POST \
  "https://你的-worker.你的子域.workers.dev/api/fetch_video_profile" \
  -H "Content-Type: application/json" \
  --data '{"url":"https://weixin.qq.com/sph/真实分享链接"}'
```

Windows PowerShell 示例：

```powershell
$body = @{ url = "https://weixin.qq.com/sph/真实分享链接" } | ConvertTo-Json
Invoke-RestMethod `
  -Method Post `
  -Uri "https://你的-worker.你的子域.workers.dev/api/fetch_video_profile" `
  -ContentType "application/json" `
  -Body $body
```

请求成功时会返回 JSON，通常可以通过 `errCode` 和 `data.feedInfo` 判断解析结果。缺少 `url` 时返回 HTTP 400；Cookie 失效或解析失败时通常返回 HTTP 500。当前接口没有访问鉴权，请勿公开接口地址。

### 页面能打开，但视频号链接解析失败

通常是元宝 Cookie 不完整或已失效。重新登录腾讯元宝，获取新 Cookie，更新配置后再次部署。

## 八、安全说明

- `config.yaml` 是 Git 跟踪文件。填写真实凭证后会显示为项目修改，提交或推送前必须确认没有把真实 Token、Cookie 提交到仓库。
- Cookie 会作为目标 Worker 的 `COOKIE` binding 上传到 Cloudflare。
- 当前业务 Worker 接口没有访问鉴权且允许跨域请求，仅建议个人使用。不要公开传播部署后的接口地址。
- Token 或 Cookie 泄露后，应立即在对应平台轮换。

## 工作原理

```text
macOS / Windows 启动命令
    ↓
src/launcher.js
    ↓
src/cli.js → config.yaml
    ↓
src/deploy.js
    ↓ 上传 worker.js + index.html + icon.png
Cloudflare Worker
```

三个原始资源是部署内容的单一权威来源，没有生成模板或隐藏副本。

## 来源和许可

再分发须保留仓库中的 `LICENSE`；该许可证包含 Commons Clause，不允许销售本软件或以其核心功能提供收费产品或服务。
