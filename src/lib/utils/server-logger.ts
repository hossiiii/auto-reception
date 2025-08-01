/**
 * サーバー専用ログシステム
 * Next.js開発サーバー起動時にログ設定を表示
 */

let isInitialized = false;

export function initializeServerLogger() {
  // 一度だけ実行
  if (isInitialized || typeof window !== 'undefined') {
    return;
  }
  
  isInitialized = true;
  
  const configLevel = process.env.LOG_LEVEL || 'info';
  const configCategories = process.env.LOG_CATEGORIES || '';
  
  console.log('\x1b[36m╭─────────────────────────────────────────────────────────────╮\x1b[0m');
  console.log('\x1b[36m│                    🤖 AI受付システム                        │\x1b[0m');
  console.log('\x1b[36m│                     デバッグログ有効                        │\x1b[0m');
  console.log('\x1b[36m├─────────────────────────────────────────────────────────────┤\x1b[0m');
  console.log(`\x1b[36m│\x1b[0m ログレベル: \x1b[33m${configLevel.toUpperCase()}\x1b[0m`);
  console.log(`\x1b[36m│\x1b[0m カテゴリ  : \x1b[33m${configCategories === '' ? 'ALL' : configCategories}\x1b[0m`);
  console.log('\x1b[36m├─────────────────────────────────────────────────────────────┤\x1b[0m');
  console.log('\x1b[36m│\x1b[0m カテゴリ凡例:');
  console.log('\x1b[36m│\x1b[0m  \x1b[36m[CONVERSATION ]\x1b[0m 会話フロー（音声認識・応答生成）');
  console.log('\x1b[36m│\x1b[0m  \x1b[32m[CALENDAR     ]\x1b[0m カレンダー操作（検索・API呼び出し）');
  console.log('\x1b[36m│\x1b[0m  \x1b[35m[AI_DECISION  ]\x1b[0m AI判断（名前抽出・用件分類）');
  console.log('\x1b[36m│\x1b[0m  \x1b[33m[WEBRTC       ]\x1b[0m WebRTC接続（音声通信）');
  console.log('\x1b[36m│\x1b[0m  \x1b[34m[SYSTEM       ]\x1b[0m システム操作（初期化・API）');
  console.log('\x1b[36m╰─────────────────────────────────────────────────────────────╯\x1b[0m');
  console.log();
}