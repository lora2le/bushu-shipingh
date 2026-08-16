import { readFile } from "node:fs/promises";

import { parse } from "yaml";

function requiredString(section, key, label) {
  const value = section?.[key];
  if (typeof value !== "string" || !value.trim() || value.trim().startsWith("你的")) {
    throw new Error(`配置项 ${label} 未填写。`);
  }
  return value.trim();
}

export function validateConfig(config) {
  const cloudflare = config?.cloudflare;
  if (!cloudflare || typeof cloudflare !== "object" || Array.isArray(cloudflare)) {
    throw new Error("配置文件缺少 cloudflare 节点。");
  }

  const accountId = requiredString(cloudflare, "accountId", "cloudflare.accountId");
  const apiToken = requiredString(cloudflare, "apiToken", "cloudflare.apiToken");
  const workerName = requiredString(cloudflare, "sphWorkerName", "cloudflare.sphWorkerName");
  const cookie = requiredString(cloudflare, "sphCookie", "cloudflare.sphCookie");

  if (!/^[0-9a-f]{32}$/i.test(accountId)) {
    throw new Error("cloudflare.accountId 应为 32 位十六进制 Account ID。");
  }
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(workerName)) {
    throw new Error("cloudflare.sphWorkerName 只能包含小写字母、数字和短横线，长度为 1–63 个字符，且不能以短横线开头或结尾。");
  }

  return { accountId, apiToken, workerName, cookie };
}

export async function loadConfig(configPath) {
  let source;
  try {
    source = await readFile(configPath, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") throw new Error(`找不到配置文件：${configPath}`);
    throw error;
  }

  let config;
  try {
    config = parse(source);
  } catch (error) {
    throw new Error(`配置文件不是有效的 YAML：${error.message}`);
  }
  return validateConfig(config);
}

