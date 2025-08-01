/**
 * デバッグ用ログシステム
 * AI判断、カレンダー確認、会話フローをトラッキング
 */

export type LogLevel = 'info' | 'warn' | 'error' | 'debug';
export type LogCategory = 'conversation' | 'calendar' | 'ai_decision' | 'webrtc' | 'system';

export interface LogEntry {
  id: string;
  timestamp: Date;
  level: LogLevel;
  category: LogCategory;
  message: string;
  data?: any;
  userId?: string;
  sessionId?: string;
}

class ReceptionLogger {
  private logs: LogEntry[] = [];
  private maxLogs = 1000;
  private sessionId: string;
  private subscribers: Set<(logs: LogEntry[]) => void> = new Set();

  constructor() {
    this.sessionId = this.generateSessionId();
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateLogId(): string {
    return `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * ログレベルがフィルタ条件を満たすかチェック
   */
  private shouldLog(level: LogLevel, category: LogCategory): boolean {
    // サーバーサイドでのみ環境変数チェック
    if (typeof window === 'undefined') {
      const configLevel = process.env.LOG_LEVEL || 'info';
      const configCategories = process.env.LOG_CATEGORIES;
      
      // レベルフィルタ
      const levelPriority = { debug: 0, info: 1, warn: 2, error: 3 };
      const configPriority = levelPriority[configLevel as LogLevel] ?? 1;
      const currentPriority = levelPriority[level] ?? 1;
      
      if (currentPriority < configPriority) {
        return false;
      }
      
      // カテゴリフィルタ
      if (configCategories && configCategories.trim()) {
        const allowedCategories = configCategories.split(',').map(c => c.trim());
        if (!allowedCategories.includes(category)) {
          return false;
        }
      }
    }
    
    return true;
  }

  /**
   * ログエントリを追加
   */
  log(
    level: LogLevel,
    category: LogCategory,
    message: string,
    data?: any,
    userId?: string
  ): void {
    // フィルタチェック
    if (!this.shouldLog(level, category)) {
      return;
    }
    const entry: LogEntry = {
      id: this.generateLogId(),
      timestamp: new Date(),
      level,
      category,
      message,
      data: data ? JSON.parse(JSON.stringify(data)) : undefined,
      userId,
      sessionId: this.sessionId,
    };

    this.logs.unshift(entry);

    // 最大ログ数を制限
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(0, this.maxLogs);
    }

    // コンソールにも出力
    this.logToConsole(entry);

    // サブスクライバーに通知
    this.notifySubscribers();
  }

  private logToConsole(entry: LogEntry): void {
    if (typeof window === 'undefined') {
      // サーバーサイド - 直接コンソール出力
      this.logToServerConsole(entry);
    } else {
      // クライアントサイド - サーバーにログを送信
      this.sendLogToServer(entry);
    }
  }

  private logToServerConsole(entry: LogEntry): void {
    const timestamp = entry.timestamp.toLocaleTimeString('ja-JP', {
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
    const categoryColor = categoryColors[entry.category] || '\x1b[37m';
    const levelColor = levelColors[entry.level] || '\x1b[37m';
    
    const categoryBadge = `${categoryColor}[${entry.category.toUpperCase().padEnd(12)}]${reset}`;
    const levelBadge = `${levelColor}${entry.level.toUpperCase().padEnd(5)}${reset}`;
    const timePrefix = `\x1b[90m${timestamp}${reset}`;
    
    let message = `${timePrefix} ${categoryBadge} ${levelBadge} ${entry.message}`;
    
    // データがある場合は簡潔に表示
    if (entry.data) {
      const dataStr = this.formatDataForConsole(entry.data);
      if (dataStr) {
        message += `\n${''.padEnd(43)} ${dataStr}`;
      }
    }

    switch (entry.level) {
      case 'error':
        console.error(message);
        if (entry.data && (entry.data.error || entry.data.stack)) {
          console.error(`${''.padEnd(43)} \x1b[31m詳細: ${entry.data.error || entry.data.stack}\x1b[0m`);
        }
        break;
      case 'warn':
        console.warn(message);
        break;
      case 'debug':
        console.debug(message);
        break;
      default:
        console.log(message);
    }
  }

  private async sendLogToServer(entry: LogEntry): Promise<void> {
    try {
      await fetch('/api/log', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          level: entry.level,
          category: entry.category,
          message: entry.message,
          data: entry.data,
        }),
      });
    } catch (error) {
      // サーバーへの送信に失敗した場合は、ブラウザコンソールにフォールバック
      console.log(`[${entry.category.toUpperCase()}] ${entry.message}`, entry.data);
    }
  }

  private formatDataForConsole(data: any): string {
    if (!data) return '';
    
    try {
      // 重要なフィールドのみを抽出して表示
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

  /**
   * 会話ログ
   */
  logConversation(message: string, data?: any): void {
    this.log('info', 'conversation', message, data);
  }

  /**
   * AIの判断ログ
   */
  logAIDecision(message: string, data?: any): void {
    this.log('info', 'ai_decision', message, data);
  }

  /**
   * カレンダー操作ログ
   */
  logCalendar(message: string, data?: any): void {
    this.log('info', 'calendar', message, data);
  }

  /**
   * WebRTC操作ログ
   */
  logWebRTC(message: string, data?: any): void {
    this.log('debug', 'webrtc', message, data);
  }

  /**
   * システムログ
   */
  logSystem(message: string, data?: any): void {
    this.log('info', 'system', message, data);
  }

  /**
   * エラーログ
   */
  logError(message: string, error?: any): void {
    this.log('error', 'system', message, error);
  }

  /**
   * ログをフィルタリングして取得
   */
  getLogs(
    category?: LogCategory,
    level?: LogLevel,
    limit?: number
  ): LogEntry[] {
    let filteredLogs = this.logs;

    if (category) {
      filteredLogs = filteredLogs.filter(log => log.category === category);
    }

    if (level) {
      filteredLogs = filteredLogs.filter(log => log.level === level);
    }

    if (limit) {
      filteredLogs = filteredLogs.slice(0, limit);
    }

    return filteredLogs;
  }

  /**
   * 全ログを取得
   */
  getAllLogs(): LogEntry[] {
    return [...this.logs];
  }

  /**
   * ログをクリア
   */
  clearLogs(): void {
    this.logs = [];
    this.notifySubscribers();
  }

  /**
   * ログ変更の購読
   */
  subscribe(callback: (logs: LogEntry[]) => void): () => void {
    this.subscribers.add(callback);
    return () => {
      this.subscribers.delete(callback);
    };
  }

  private notifySubscribers(): void {
    this.subscribers.forEach(callback => {
      try {
        callback([...this.logs]);
      } catch (error) {
        console.error('Error notifying log subscriber:', error);
      }
    });
  }

  /**
   * セッションIDを取得
   */
  getSessionId(): string {
    return this.sessionId;
  }

  /**
   * ログを JSON として出力
   */
  exportLogs(): string {
    return JSON.stringify({
      sessionId: this.sessionId,
      exportedAt: new Date().toISOString(),
      logs: this.logs,
    }, null, 2);
  }

  /**
   * 会話フローの開始ログ
   */
  logConversationStart(visitorInput: string): void {
    this.logConversation('会話フロー開始', {
      visitorInput,
      step: 'start',
    });
  }

  /**
   * 名前抽出の結果ログ
   */
  logNameExtraction(visitorInput: string, extractedName: string | null): void {
    this.logAIDecision('来訪者名前抽出', {
      input: visitorInput,
      extractedName,
      success: !!extractedName,
    });
  }

  /**
   * 用件判定の結果ログ
   */
  logPurposeClassification(visitorInput: string, purpose: string): void {
    this.logAIDecision('来訪者用件判定', {
      input: visitorInput,
      classifiedPurpose: purpose,
    });
  }

  /**
   * カレンダー検索の開始ログ
   */
  logCalendarSearchStart(searchTerm: string, calendars: string[]): void {
    this.logCalendar('カレンダー検索開始', {
      searchTerm,
      calendarsToSearch: calendars,
    });
  }

  /**
   * カレンダー検索の結果ログ
   */
  logCalendarSearchResult(searchTerm: string, found: boolean, events: any[]): void {
    this.logCalendar('カレンダー検索結果', {
      searchTerm,
      reservationFound: found,
      eventsCount: events.length,
      events: events.map(e => ({
        summary: e.summary,
        start: e.start?.dateTime || e.start?.date,
        attendees: e.attendees?.length || 0,
      })),
    });
  }

  /**
   * 最終応答の生成ログ
   */
  logResponseGeneration(purpose: string, hasReservation: boolean, response: string): void {
    this.logAIDecision('最終応答生成', {
      visitorPurpose: purpose,
      reservationFound: hasReservation,
      generatedResponse: response,
    });
  }

  /**
   * セッション統計の取得
   */
  getSessionStats(): {
    totalLogs: number;
    conversationLogs: number;
    calendarLogs: number;
    aiDecisionLogs: number;
    errorLogs: number;
    sessionDuration: number;
  } {
    const now = new Date();
    const firstLog = this.logs[this.logs.length - 1];
    const sessionStart = firstLog ? firstLog.timestamp : now;
    
    return {
      totalLogs: this.logs.length,
      conversationLogs: this.logs.filter(l => l.category === 'conversation').length,
      calendarLogs: this.logs.filter(l => l.category === 'calendar').length,
      aiDecisionLogs: this.logs.filter(l => l.category === 'ai_decision').length,
      errorLogs: this.logs.filter(l => l.level === 'error').length,
      sessionDuration: now.getTime() - sessionStart.getTime(),
    };
  }
}

// シングルトンインスタンス
export const receptionLogger = new ReceptionLogger();

// デバッグ用のグローバル関数
if (typeof window !== 'undefined') {
  (window as any).receptionLogger = receptionLogger;
}