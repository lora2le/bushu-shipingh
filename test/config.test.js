import assert from "node:assert/strict";
import test from "node:test";

import { loadConfig, validateConfig } from "../src/config.js";

const validConfig = {
  cloudflare: {
    accountId: "0123456789abcdef0123456789abcdef",
    apiToken: "token",
    sphWorkerName: "wx-sph-demo",
    sphCookie: "cookie=value",
  },
};

test("接受完整的 Cloudflare 部署配置", () => {
  assert.deepEqual(validateConfig(validConfig), {
    accountId: validConfig.cloudflare.accountId,
    apiToken: "token",
    workerName: "wx-sph-demo",
    cookie: "cookie=value",
  });
});

test("拒绝模板占位值和非法 Worker 名称", () => {
  assert.throws(
    () => validateConfig({ cloudflare: { ...validConfig.cloudflare, apiToken: "你的 Cloudflare API Token" } }),
    /apiToken 未填写/,
  );
  assert.throws(
    () => validateConfig({ cloudflare: { ...validConfig.cloudflare, sphWorkerName: "非法名称" } }),
    /sphWorkerName 只能包含/,
  );
});

test("可以解析项目配置并在联网前拒绝占位值", async () => {
  await assert.rejects(
    loadConfig(new URL("../config.yaml", import.meta.url)),
    /cloudflare.accountId 未填写/,
  );
});
