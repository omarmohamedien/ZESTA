import { rename, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';

const apiDir = 'app/api';
const hiddenApiDir = '.pages-api';

async function build() {
  await rm(hiddenApiDir, { recursive: true, force: true });
  await rename(apiDir, hiddenApiDir);

  try {
    await new Promise((resolve, reject) => {
      const child = spawn('npm', ['run', 'build'], {
        stdio: 'inherit',
        env: {
          ...process.env,
          GITHUB_PAGES: 'true',
          NEXT_PUBLIC_GITHUB_PAGES: 'true',
        },
      });
      child.on('error', reject);
      child.on('exit', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`Static build exited with code ${code}`));
      });
    });
  } finally {
    await rm(apiDir, { recursive: true, force: true });
    await rename(hiddenApiDir, apiDir);
  }
}

build().catch((error) => {
  console.error(error);
  process.exit(1);
});
