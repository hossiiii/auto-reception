import { NextRequest, NextResponse } from 'next/server';
import { receptionLogger } from '@/lib/utils/logger';
import { initializeServerLogger } from '@/lib/utils/server-logger';

export async function GET() {
  initializeServerLogger();
  
  console.log('\n🔥 テストログ開始: サーバーコンソールでカラーログが表示されているか確認\n');
  
  // 直接console.logでテスト
  console.log('\x1b[36m[TEST LOG    ]\x1b[0m \x1b[37mINFO \x1b[0m 直接コンソールログテスト');
  console.log('\x1b[32m[CALENDAR     ]\x1b[0m \x1b[37mINFO \x1b[0m カレンダーログテスト');
  console.log('\x1b[35m[AI_DECISION  ]\x1b[0m \x1b[37mINFO \x1b[0m AI判断ログテスト');
  console.log('\x1b[31m[ERROR        ]\x1b[0m \x1b[31mERROR\x1b[0m エラーログテスト');
  
  // receptionLoggerでもテスト
  receptionLogger.logSystem('テストログ - システム', { testData: 'システムテスト' });
  receptionLogger.logConversation('テストログ - 会話', { 
    visitorInput: 'こんにちは、田中です',
    purpose: 'meeting'
  });
  receptionLogger.logCalendar('テストログ - カレンダー', { 
    reservationFound: true,
    eventsFound: 2
  });
  receptionLogger.logAIDecision('テストログ - AI判断', { 
    extractedName: '田中',
    matchedKeywords: ['会議', '予約']
  });
  receptionLogger.logWebRTC('テストログ - WebRTC', { status: '接続完了' });
  receptionLogger.logError('テストログ - エラー', { error: 'テストエラーメッセージ' });
  
  console.log('\n🔥 テストログ終了\n');
  
  return NextResponse.json({
    success: true,
    message: 'ログテストが実行されました。npm run devのコンソールを確認してください。',
    timestamp: new Date().toISOString(),
  });
}