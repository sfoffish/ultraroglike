// 当 github.com:443 不可达时，用 GitHub Git Data API 推送当前提交。
// 需要环境变量 GH_TOKEN；允许远端 HEAD 与本地父提交不同 SHA，但树必须一致。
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
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'User-Agent': 'dsh',
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} ${r.status}: ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : null;
};

const sh = (cmd) => execSync(cmd, { encoding: 'utf8' }).trim();
const blobOf = (path) => {
  const sha = sh(`git rev-parse HEAD:${path}`);
  return execSync(`git cat-file blob ${sha}`, { maxBuffer: 64 * 1024 * 1024 }).toString('base64');
};

const localHead = sh('git rev-parse HEAD');
const parent = sh('git rev-parse HEAD~1');
const parentTree = sh(`git show -s --format=%T ${parent}`);
const message = sh('git log -1 --pretty=%B');

const ref = await api('GET', `/repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`);
const remoteHead = ref.object.sha;
const remoteCommit = await api('GET', `/repos/${OWNER}/${REPO}/git/commits/${remoteHead}`);
if (remoteHead !== parent && remoteCommit.tree.sha !== parentTree) {
  throw new Error(`远端树与本地父提交不一致，先同步：remote ${remoteHead} / parent ${parent}`);
}

const status = sh('git diff-tree --no-commit-id --name-status -r HEAD')
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    const [code, ...rest] = line.split('\t');
    return { code: code[0], path: rest.join('\t') };
  });
console.log('changed', status.map((s) => `${s.code} ${s.path}`).join(', '));

const tree = [];
for (const item of status) {
  if (item.code === 'D') {
    tree.push({ path: item.path, mode: '100644', type: 'blob', sha: null });
    continue;
  }
  const blob = await api('POST', `/repos/${OWNER}/${REPO}/git/blobs`, {
    content: blobOf(item.path),
    encoding: 'base64',
  });
  tree.push({ path: item.path, mode: '100644', type: 'blob', sha: blob.sha });
}

const newTree = await api('POST', `/repos/${OWNER}/${REPO}/git/trees`, {
  base_tree: remoteCommit.tree.sha,
  tree,
});
const newCommit = await api('POST', `/repos/${OWNER}/${REPO}/git/commits`, {
  message,
  tree: newTree.sha,
  parents: [remoteHead],
});
await api('PATCH', `/repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`, { sha: newCommit.sha });
const localTree = sh('git show -s --format=%T HEAD');
const check = await api('GET', `/repos/${OWNER}/${REPO}/git/commits/${newCommit.sha}`);
console.log('pushed', newCommit.sha, 'tree equal:', check.tree.sha === localTree);
