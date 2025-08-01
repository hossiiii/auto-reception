import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  console.log('\n========================================');
  console.log('シンプルテスト: この行が見えれば、コンソールログは動作しています');
  console.log('現在時刻:', new Date().toISOString());
  console.log('環境変数 LOG_LEVEL:', process.env.LOG_LEVEL);
  console.log('環境変数 LOG_CATEGORIES:', process.env.LOG_CATEGORIES);
  console.log('環境変数 DEBUG:', process.env.DEBUG);
  console.log('========================================\n');
  
  return NextResponse.json({
    success: true,
    message: 'コンソールを確認してください',
    env: {
      LOG_LEVEL: process.env.LOG_LEVEL,
      LOG_CATEGORIES: process.env.LOG_CATEGORIES,
      DEBUG: process.env.DEBUG,
    }
  });
}