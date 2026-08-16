#!/usr/bin/env node

import { resolve } from "node:path";

import { loadConfig } from "./config.js";
import { deployBusinessWorker } from "./deploy.js";

function printHelp() {
  console.log(`视频号 Cloudflare Worker 部署器

用法：
  npm run deploy
  npm run deploy -- ./其他配置.yaml

默认读取当前目录下的 config.yaml。`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    return;
  }
  if (args.length > 1) throw new Error("只接受一个可选的配置文件路径。");
  if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0") {
    throw new Error("检测到 NODE_TLS_REJECT_UNAUTHORIZED=0，TLS 证书校验已被关闭；请移除该环境变量后重试。");
  }

  const configPath = resolve(args[0] || "config.yaml");
  const config = await loadConfig(configPath);
  console.log(`开始部署 Worker：${config.workerName}`);
  const result = await deployBusinessWorker(config);
  console.log(`部署完成\n网页地址：${result.webUrl}\n接口地址：${result.apiUrl}`);
}

main().catch((error) => {
  console.error(`部署失败：${error instanceof Error ? error.message : "未知错误"}`);
  process.exitCode = 1;
});
