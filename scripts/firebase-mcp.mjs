// Tiny client for the Firebase CLI's MCP server (`firebase mcp`), so scripts can
// use the signed-in CLI's credentials without handling tokens themselves.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

export async function withFirebaseMcp(fn) {
  // The repo's own .firebaserc points at the demo project; the live rules are in gopinath-apps, so run from a
  // throwaway folder that names it (works in a fresh clone too).
  const dir = mkdtempSync(path.join(tmpdir(), 'hr-rules-'));
  writeFileSync(path.join(dir, '.firebaserc'), JSON.stringify({ projects: { default: 'gopinath-apps' } }));
  writeFileSync(path.join(dir, 'firebase.json'), '{}');
  const p = spawn('npx', ['firebase-tools', 'mcp'], { stdio: ['pipe', 'pipe', 'inherit'], cwd: dir });
  let buf = '';
  let id = 0;
  const pending = new Map();
  p.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      if (!line.trim()) continue;
      const msg = JSON.parse(line);
      const cb = pending.get(msg.id);
      if (cb) { pending.delete(msg.id); cb(msg); }
    }
  });
  const request = (method, params) => new Promise((resolve) => {
    const myId = ++id;
    pending.set(myId, resolve);
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: myId, method, params }) + '\n');
  });
  await request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'hill-ride-scripts', version: '1' } });
  p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const call = async (name, args = {}) => {
    const msg = await request('tools/call', { name, arguments: args });
    if (msg.error) throw new Error(JSON.stringify(msg.error));
    const text = (msg.result?.content ?? []).map((c) => c.text).join('\n');
    if (msg.result?.isError) throw new Error(text);
    return text;
  };
  try { return await fn(call); } finally { p.kill(); }
}
