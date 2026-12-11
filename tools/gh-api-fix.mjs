import fs from 'node:fs';
import { execSync } from 'node:child_process';

const OWNER = 'sfoffish';
const REPO = 'ultraroglike';
const BRANCH = 'main';
const TOKEN = process.env.GH_TOKEN;
if (!TOKEN) throw new Error('缺少 GH_TOKEN');
const api = async (method, path, body) => {
  const r = await fetch(`https://api.github.com${path}`, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, 'User-Agent': 'dsh', Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} ${r.status}: ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
};
const sh = (cmd) => execSync(cmd, { encoding: 'utf8' }).trim();

const localTree = sh('git show -s --format=%T HEAD');
const path = 'css/style.css';
const blobSha = sh(`git rev-parse HEAD:${path}`);
const content = execSync(`git cat-file blob ${blobSha}`, { maxBuffer: 32 * 1024 * 1024 }).toString('base64');

const ref = await api('GET', `/repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`);
const head = ref.object.sha;
const headCommit = await api('GET', `/repos/${OWNER}/${REPO}/git/commits/${head}`);
const blob = await api('POST', `/repos/${OWNER}/${REPO}/git/blobs`, { content, encoding: 'base64' });
const tree = await api('POST', `/repos/${OWNER}/${REPO}/git/trees`, {
  base_tree: headCommit.tree.sha,
  tree: [{ path, mode: '100644', type: 'blob', sha: blob.sha }],
});
const commit = await api('POST', `/repos/${OWNER}/${REPO}/git/commits`, {
  message: '修正样式表行尾，与本地提交一致',
  tree: tree.sha,
  parents: [head],
});
await api('PATCH', `/repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`, { sha: commit.sha });
const check = await api('GET', `/repos/${OWNER}/${REPO}/git/commits/${commit.sha}`);
console.log('pushed', commit.sha, 'tree equal:', check.tree.sha === localTree);
