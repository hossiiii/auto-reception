import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  console.log('\n========================================');
  console.log('環境変数テスト開始');
  console.log('========================================\n');
  
  try {
    const hasServiceAccountKey = !!process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
    const hasCalendarIds = !!process.env.MEETING_ROOM_CALENDAR_IDS;
    
    console.log('GOOGLE_SERVICE_ACCOUNT_KEY存在:', hasServiceAccountKey);
    console.log('MEETING_ROOM_CALENDAR_IDS存在:', hasCalendarIds);
    console.log('LOG_LEVEL:', process.env.LOG_LEVEL);
    console.log('LOG_CATEGORIES:', process.env.LOG_CATEGORIES);
    
    if (hasServiceAccountKey) {
      try {
        const keyStr = process.env.GOOGLE_SERVICE_ACCOUNT_KEY!;
        console.log('サービスアカウントキー文字列長:', keyStr.length);
        console.log('サービスアカウントキー最初の100文字:', keyStr.substring(0, 100));
        
        // JSONパース試行
        const parsed = JSON.parse(keyStr.replace(/\\n/g, '\n'));
        console.log('JSON解析成功');
        console.log('プロジェクトID:', parsed.project_id);
        console.log('クライアントメール:', parsed.client_email);
      } catch (parseError) {
        console.error('JSON解析エラー:', parseError);
      }
    }
    
    if (hasCalendarIds) {
      console.log('カレンダーID:', process.env.MEETING_ROOM_CALENDAR_IDS);
    }
    
    console.log('\n========================================');
    console.log('環境変数テスト完了');
    console.log('========================================\n');
    
    return NextResponse.json({
      success: true,
      hasServiceAccountKey,
      hasCalendarIds,
      logLevel: process.env.LOG_LEVEL,
      logCategories: process.env.LOG_CATEGORIES,
      message: '環境変数テストが完了しました。サーバーコンソールで詳細を確認してください。'
    });
    
  } catch (error) {
    console.error('環境変数テストエラー:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : String(error),
      message: '環境変数テストでエラーが発生しました。'
    }, { status: 500 });
  }
}