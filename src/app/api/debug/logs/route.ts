import { NextRequest, NextResponse } from 'next/server';
import { receptionLogger } from '@/lib/utils/logger';

/**
 * Debug Logs API Endpoint
 * サーバー側でログを確認するためのエンドポイント
 */

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const level = searchParams.get('level');
    const limit = searchParams.get('limit');

    // パラメータの検証
    const validCategories = ['conversation', 'calendar', 'ai_decision', 'webrtc', 'system'];
    const validLevels = ['info', 'warn', 'error', 'debug'];

    const categoryFilter = category && validCategories.includes(category) 
      ? category as any : undefined;
    const levelFilter = level && validLevels.includes(level) 
      ? level as any : undefined;
    const limitNumber = limit ? parseInt(limit, 10) : undefined;

    // ログを取得
    const logs = receptionLogger.getLogs(categoryFilter, levelFilter, limitNumber);
    const stats = receptionLogger.getSessionStats();

    return NextResponse.json({
      success: true,
      sessionId: receptionLogger.getSessionId(),
      stats,
      logs,
      filters: {
        category: categoryFilter,
        level: levelFilter,
        limit: limitNumber,
      },
      total: logs.length,
    });

  } catch (error: any) {
    console.error('Debug logs API error:', error);
    return NextResponse.json({
      success: false,
      error: error.message,
    }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    receptionLogger.clearLogs();
    
    return NextResponse.json({
      success: true,
      message: 'ログをクリアしました',
    });

  } catch (error: any) {
    console.error('Clear logs API error:', error);
    return NextResponse.json({
      success: false,
      error: error.message,
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    // ログエクスポート機能
    const exportData = receptionLogger.exportLogs();
    
    return new NextResponse(exportData, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="reception-logs-${Date.now()}.json"`,
      },
    });

  } catch (error: any) {
    console.error('Export logs API error:', error);
    return NextResponse.json({
      success: false,
      error: error.message,
    }, { status: 500 });
  }
}

// Enable CORS
export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}