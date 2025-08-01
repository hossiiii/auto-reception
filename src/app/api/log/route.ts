import { NextRequest, NextResponse } from 'next/server';
import { initializeServerLogger } from '@/lib/utils/server-logger';

// サーバーログ初期化
initializeServerLogger();

export async function POST(request: NextRequest) {
  try {
    const { level, category, message, data } = await request.json();
    
    const timestamp = new Date().toLocaleTimeString('ja-JP', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      fractionalSecondDigits: 3
    });
    
    const categoryColors = {
      conversation: '\x1b[36m', // Cyan
      calendar: '\x1b[32m',     // Green
      ai_decision: '\x1b[35m',  // Magenta
      webrtc: '\x1b[33m',       // Yellow
      system: '\x1b[34m',       // Blue
    };
    
    const levelColors = {
      error: '\x1b[31m',   // Red
      warn: '\x1b[33m',    // Yellow
      info: '\x1b[37m',    // White
      debug: '\x1b[90m',   // Gray
    };
    
    const reset = '\x1b[0m';
    const categoryColor = categoryColors[category] || '\x1b[37m';
    const levelColor = levelColors[level] || '\x1b[37m';
    
    const categoryBadge = `${categoryColor}[${category.toUpperCase().padEnd(12)}]${reset}`;
    const levelBadge = `${levelColor}${level.toUpperCase().padEnd(5)}${reset}`;
    const timePrefix = `\x1b[90m${timestamp}${reset}`;
    
    let logMessage = `${timePrefix} ${categoryBadge} ${levelBadge} ${message}`;
    
    // データがある場合は簡潔に表示
    if (data) {
      const dataStr = formatDataForConsole(data);
      if (dataStr) {
        logMessage += `\n${''.padEnd(43)} ${dataStr}`;
      }
    }

    switch (level) {
      case 'error':
        console.error(logMessage);
        if (data && (data.error || data.stack)) {
          console.error(`${''.padEnd(43)} \x1b[31m詳細: ${data.error || data.stack}\x1b[0m`);
        }
        break;
      case 'warn':
        console.warn(logMessage);
        break;
      case 'debug':
        console.debug(logMessage);
        break;
      default:
        console.log(logMessage);
    }

    return NextResponse.json({ success: true });

  } catch (error: any) {
    console.error('Log API error:', error);
    return NextResponse.json({
      success: false,
      error: error.message,
    }, { status: 500 });
  }
}

function formatDataForConsole(data: any): string {
  if (!data) return '';
  
  try {
    const important: string[] = [];
    
    if (data.visitorInput) important.push(`入力:"${data.visitorInput}"`);
    if (data.extractedName) important.push(`名前:${data.extractedName}`);
    if (data.purpose) important.push(`用件:${data.purpose}`);
    if (data.matchedKeywords?.length) important.push(`キーワード:[${data.matchedKeywords.join(',')}]`);
    if (data.reservationFound !== undefined) important.push(`予約:${data.reservationFound ? '見つかった' : '見つからない'}`);
    if (data.eventsFound !== undefined) important.push(`イベント数:${data.eventsFound}`);
    if (data.actionRequired) important.push(`アクション:${data.actionRequired}`);
    if (data.transcript) important.push(`認識:"${data.transcript}"`);
    if (data.responseMessage && data.responseMessage.length < 50) important.push(`応答:"${data.responseMessage}"`);
    if (data.roomName) important.push(`部屋:${data.roomName}`);
    if (data.error && typeof data.error === 'string') important.push(`エラー:${data.error}`);
    if (data.status) important.push(`状態:${data.status}`);
    
    return important.length > 0 ? `(${important.join(', ')})` : '';
  } catch (error) {
    return '';
  }
}