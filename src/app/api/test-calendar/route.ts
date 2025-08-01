import { NextRequest, NextResponse } from 'next/server';
import { processVisitorInput } from '@/lib/tools/calendarTools';
import { receptionLogger } from '@/lib/utils/logger';

export async function GET() {
  console.log('\n========================================');
  console.log('カレンダーツールテストAPI開始');
  console.log('========================================\n');
  
  try {
    // テスト用の入力で処理を実行
    const testInput = "田中と申します。会議で来ました。";
    
    console.log('テスト入力:', testInput);
    console.log('processVisitorInput実行中...\n');
    
    const result = await processVisitorInput(testInput);
    
    console.log('\n========================================');
    console.log('カレンダーツールテスト完了');
    console.log('結果:', JSON.stringify(result, null, 2));
    console.log('========================================\n');
    
    return NextResponse.json({
      success: true,
      testInput,
      result,
      message: 'カレンダーツールのテストが完了しました。サーバーコンソールでログを確認してください。'
    });
    
  } catch (error) {
    console.error('カレンダーツールテストエラー:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : String(error),
      message: 'カレンダーツールのテストでエラーが発生しました。'
    }, { status: 500 });
  }
}