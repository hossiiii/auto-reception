#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');

// 環境変数を設定
process.env.NODE_ENV = 'development';
process.env.FORCE_COLOR = '1';  // カラー出力を強制

console.log('\x1b[36m╭─────────────────────────────────────────────────────────────╮\x1b[0m');
console.log('\x1b[36m│                    🤖 AI受付システム                        │\x1b[0m');
console.log('\x1b[36m│                     開発サーバー起動中                      │\x1b[0m');
console.log('\x1b[36m╰─────────────────────────────────────────────────────────────╯\x1b[0m');
console.log();

// Next.js開発サーバーを起動
const nextDev = spawn('npx', ['next', 'dev'], {
  cwd: path.resolve(__dirname, '..'),
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'development',
    FORCE_COLOR: '1',
  },
});

// プロセス終了時の処理
process.on('SIGINT', () => {
  nextDev.kill('SIGINT');
  process.exit(0);
});

process.on('SIGTERM', () => {
  nextDev.kill('SIGTERM');
  process.exit(0);
});