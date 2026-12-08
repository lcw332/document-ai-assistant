// (c) 2026 Jose AI (https://www.linhut.cn)
// https://github.com/linhut/document-ai-assistant
// Licensed under the MIT License. See the LICENSE file for details.

/**
 * electron-builder afterPack hook.
 *
 * 未配置开发者证书时 electron-builder 会跳过签名，而 Apple Silicon 要求
 * 可执行文件至少具备 ad-hoc 签名。这里在打包完成后做一次 ad-hoc 签名，
 * 保证本地构建产物可以直接运行；若后续配置了正式证书，正式签名会覆盖它。
 */
const { execFileSync } = require('child_process');
const path = require('path');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'darwin') return;

  const appName = context.packager.appInfo.productFilename;
  const appPath = path.join(context.appOutDir, `${appName}.app`);

  console.log(`[after-pack] ad-hoc signing ${appPath}`);
  execFileSync(
    'codesign',
    ['--force', '--deep', '--sign', '-', appPath],
    { stdio: 'inherit' }
  );
};
