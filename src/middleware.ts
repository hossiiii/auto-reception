import { NextRequest, NextResponse } from 'next/server';
import { initializeServerLogger } from '@/lib/utils/server-logger';

// サーバー起動時にログシステムを初期化
initializeServerLogger();

export function middleware(request: NextRequest) {
  // 全てのリクエストに対して通常のレスポンスを返す
  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}