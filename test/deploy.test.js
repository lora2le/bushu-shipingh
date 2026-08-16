import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { deployBusinessWorker } from "../src/deploy.js";

function response(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("读取并上传三个原始资源和 COOKIE binding", async () => {
  const calls = [];
  const fetcher = async (url, options = {}) => {
    calls.push({ url, options });
    if (url.endsWith("/workers/subdomain")) {
      return response({ success: true, result: { subdomain: "demo" } });
    }
    return response({ success: true, result: { id: "worker-id" } });
  };

  const result = await deployBusinessWorker({
    accountId: "account",
    apiToken: "token",
    workerName: "sph-demo-1234",
    cookie: "private-cookie",
    fetcher,
  });

  assert.equal(calls.length, 3);
  assert.equal(calls[0].options.method, "PUT");
  const form = calls[0].options.body;
  assert.deepEqual(Array.from(form.keys()), ["metadata", "worker.js", "index.html", "icon.js"]);
  const metadata = JSON.parse(await form.get("metadata").text());
  assert.deepEqual(metadata.bindings, [{ type: "plain_text", name: "COOKIE", text: "private-cookie" }]);
  assert.equal(
    await form.get("worker.js").text(),
    await readFile(new URL("../pkg/scraper/wxchannels/worker/worker.js", import.meta.url), "utf8"),
  );
  assert.equal(
    await form.get("index.html").text(),
    await readFile(new URL("../pkg/scraper/wxchannels/worker/index.html", import.meta.url), "utf8"),
  );
  const icon = await readFile(new URL("../build/icon.png", import.meta.url));
  assert.equal(
    await form.get("icon.js").text(),
    `export default ${JSON.stringify(icon.toString("base64"))};`,
  );
  assert.equal(result.webUrl, "https://sph-demo-1234.demo.workers.dev");
});

test("上传后续步骤失败时标记为已产生远端资源", async () => {
  let call = 0;
  const fetcher = async () => {
    call += 1;
    return call === 1
      ? response({ success: true, result: { id: "worker-id" } })
      : response({ success: false, errors: [{ message: "subdomain failed" }] }, 500);
  };
  await assert.rejects(
    deployBusinessWorker({
      accountId: "account",
      apiToken: "token",
      workerName: "sph-demo-1234",
      cookie: "private-cookie",
      fetcher,
    }),
    (error) => error.workerUploaded === true,
  );
});
