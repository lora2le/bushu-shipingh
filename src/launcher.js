import { access } from "node:fs/promises";
import { constants } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG_PATH = resolve(PROJECT_ROOT, "config.yaml");
const YAML_PACKAGE_PATH = resolve(PROJECT_ROOT, "node_modules/yaml/package.json");
const MINIMUM_NODE_MAJOR = 20;

async function exists(path) {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function secureEnvironment() {
  return { ...process.env, NODE_TLS_REJECT_UNAUTHORIZED: "1" };
}

function runNpm(args) {
  const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
  const result = spawnSync(npmCommand, args, {
    cwd: PROJECT_ROOT,
    env: secureEnvironment(),
    stdio: "inherit",
  });
  if (result.error) throw new Error(`无法运行 npm：${result.error.message}`);
  return result.status ?? 1;
}

async function ensureDependencies() {
  if (await exists(YAML_PACKAGE_PATH)) return;
  console.log("首次运行，正在安装必要依赖……");
  if (runNpm(["ci"]) !== 0) throw new Error("依赖安装失败，请检查网络连接后重试。");
}

function openConfigFile() {
  let editor;
  if (process.platform === "darwin") {
    editor = spawn("open", ["-t", CONFIG_PATH], { detached: true, stdio: "ignore" });
  } else if (process.platform === "win32") {
    editor = spawn("notepad.exe", [CONFIG_PATH], { detached: true, stdio: "ignore" });
  }
  if (!editor) return;
  editor.once("error", () => console.error(`无法自动打开配置文件，请手动编辑：${CONFIG_PATH}`));
  editor.unref();
}

async function prepareConfig() {
  if (!(await exists(CONFIG_PATH))) throw new Error(`项目缺少配置文件：${CONFIG_PATH}`);
  const { loadConfig } = await import("./config.js");
  try {
    await loadConfig(CONFIG_PATH);
    return;
  } catch (error) {
    console.log(`配置尚未就绪：${error instanceof Error ? error.message : "配置无效"}`);
  }

  openConfigFile();

  if (!process.stdin.isTTY) {
    throw new Error("请直接填写项目中的 config.yaml 后重新运行启动命令。");
  }
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    await prompt.question("请在打开的编辑器中填写并保存配置，然后回到这里按回车键继续……");
  } finally {
    prompt.close();
  }
}

async function main() {
  const nodeMajor = Number.parseInt(process.versions.node.split(".")[0], 10);
  if (nodeMajor < MINIMUM_NODE_MAJOR) {
    throw new Error(`需要 Node.js ${MINIMUM_NODE_MAJOR} 或更高版本，当前版本为 ${process.versions.node}。`);
  }
  await ensureDependencies();
  await prepareConfig();
  const status = runNpm(["run", "deploy"]);
  if (status !== 0) process.exitCode = status;
}

main().catch((error) => {
  console.error(`启动失败：${error instanceof Error ? error.message : "未知错误"}`);
  process.exitCode = 1;
});
