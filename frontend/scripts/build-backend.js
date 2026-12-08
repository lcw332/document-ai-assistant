// (c) 2026 Jose AI (https://www.linhut.cn)
// https://github.com/linhut/document-ai-assistant
// Licensed under the MIT License. See the LICENSE file for details.

/**
 * 跨平台调用 build_backend.py。
 *
 * Windows 使用 python / py，macOS / Linux 使用 python3 / python，
 * 避免 preview 打包脚本绑定某一个平台。
 */
const { spawnSync } = require('child_process');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..', '..');
const script = path.join(projectRoot, 'build_backend.py');
const candidates = process.platform === 'win32' ? ['python', 'py'] : ['python3', 'python'];

for (const python of candidates) {
  const result = spawnSync(python, [script], { cwd: projectRoot, stdio: 'inherit' });

  if (result.error && result.error.code === 'ENOENT') {
    continue;
  }
  if (result.error) {
    console.error(`[build-backend] 启动 ${python} 失败: ${result.error.message}`);
    process.exit(1);
  }
  process.exit(result.status ?? 1);
}

console.error('[build-backend] 未找到 Python，请先安装 Python 3.12+ 并加入 PATH。');
process.exit(1);
