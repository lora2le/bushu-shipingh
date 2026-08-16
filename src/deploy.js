import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const API_ROOT = "https://api.cloudflare.com/client/v4";
const COMPATIBILITY_DATE = "2024-01-01";
const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ASSET_PATHS = {
  worker: resolve(PROJECT_ROOT, "pkg/scraper/wxchannels/worker/worker.js"),
  html: resolve(PROJECT_ROOT, "pkg/scraper/wxchannels/worker/index.html"),
  icon: resolve(PROJECT_ROOT, "build/icon.png"),
};

function authorization(token) {
  return { Authorization: `Bearer ${token}` };
}

function cloudflareError(status, payload) {
  const firstError = Array.isArray(payload?.errors) ? payload.errors[0] : null;
  const message = typeof firstError?.message === "string" ? firstError.message : `HTTP ${status}`;
  if (/limit|quota|maximum number/i.test(message)) return new Error("Cloudflare Worker 名额或接口额度已达上限。");
  if (status === 401 || status === 403) return new Error("Cloudflare 部署凭证无效或权限不足。");
  if (status === 409) return new Error("Worker 名称冲突，请更换名称后重试。");
  return new Error(`Cloudflare 部署失败：${message.slice(0, 180)}`);
}

async function checkedJson(response) {
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Cloudflare 接口返回异常（HTTP ${response.status}）。`);
  }
  if (!response.ok || payload.success === false) throw cloudflareError(response.status, payload);
  return payload;
}

async function loadDeploymentAssets() {
  try {
    const [workerJs, indexHtml, icon] = await Promise.all([
      readFile(ASSET_PATHS.worker, "utf8"),
      readFile(ASSET_PATHS.html, "utf8"),
      readFile(ASSET_PATHS.icon),
    ]);
    return {
      workerJs,
      indexHtml,
      iconModule: `export default ${JSON.stringify(icon.toString("base64"))};`,
    };
  } catch (error) {
    if (error?.code === "ENOENT") throw new Error(`部署资源缺失：${error.path}`);
    throw error;
  }
}

export async function deployBusinessWorker({ accountId, apiToken, workerName, cookie, fetcher = fetch }) {
  const { workerJs, indexHtml, iconModule } = await loadDeploymentAssets();
  const metadata = {
    main_module: "worker.js",
    compatibility_date: COMPATIBILITY_DATE,
    bindings: [{ type: "plain_text", name: "COOKIE", text: cookie }],
  };
  const body = new FormData();
  body.set("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  body.set("worker.js", new Blob([workerJs], { type: "application/javascript+module" }), "worker.js");
  body.set("index.html", new Blob([indexHtml], { type: "application/octet-stream" }), "index.html");
  body.set("icon.js", new Blob([iconModule], { type: "application/javascript+module" }), "icon.js");

  const scriptUrl = `${API_ROOT}/accounts/${encodeURIComponent(accountId)}/workers/scripts/${encodeURIComponent(workerName)}`;
  await checkedJson(await fetcher(scriptUrl, {
    method: "PUT",
    headers: authorization(apiToken),
    body,
  }));

  let subdomain;
  try {
    await checkedJson(await fetcher(`${scriptUrl}/subdomain`, {
      method: "POST",
      headers: { ...authorization(apiToken), "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: true }),
    }));

    const accountSubdomainUrl = `${API_ROOT}/accounts/${encodeURIComponent(accountId)}/workers/subdomain`;
    const subdomainPayload = await checkedJson(await fetcher(accountSubdomainUrl, {
      headers: authorization(apiToken),
    }));
    subdomain = subdomainPayload.result?.subdomain;
    if (!subdomain) throw new Error("未能取得 workers.dev 子域。");
  } catch (error) {
    error.workerUploaded = true;
    throw error;
  }

  const webUrl = `https://${workerName}.${subdomain}.workers.dev`;
  return { workerName, webUrl, apiUrl: `${webUrl}/api/fetch_video_profile` };
}

