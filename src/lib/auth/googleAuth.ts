import { google } from 'googleapis';
import { GoogleAuth } from 'google-auth-library';
import { receptionLogger } from '@/lib/utils/logger';

/**
 * Google Service Account Authentication for Calendar API
 * Uses service account credentials from environment variables for secure, 
 * server-side authentication without user interaction.
 */

export function getGoogleAuth(): GoogleAuth {
  try {
    receptionLogger.logSystem('Google認証初期化開始');
    
    // Parse service account credentials from environment variable
    const keyString = process.env.GOOGLE_SERVICE_ACCOUNT_KEY!;
    
    // Directly parse the JSON (testing shows this works)
    const credentials = JSON.parse(keyString);
    receptionLogger.logSystem('サービスアカウントキーパース成功', {
      projectId: credentials.project_id,
      clientEmail: credentials.client_email
    });
    
    // Private keyの形式を確認・修正
    if (credentials.private_key) {
      // private_keyに改行が正しく含まれているか確認
      if (!credentials.private_key.includes('\n')) {
        receptionLogger.logSystem('Private Key改行修正', {
          beforeLength: credentials.private_key.length
        });
        
        // PEM形式として改行を追加
        credentials.private_key = credentials.private_key
          .replace(/-----BEGIN PRIVATE KEY-----/g, '-----BEGIN PRIVATE KEY-----\n')
          .replace(/-----END PRIVATE KEY-----/g, '\n-----END PRIVATE KEY-----')
          .replace(/(.{64})/g, '$1\n')
          .replace(/\n\n/g, '\n')
          .trim();
      }
    }
    
    receptionLogger.logSystem('サービスアカウント認証情報パース完了', {
      projectId: credentials.project_id,
      clientEmail: credentials.client_email,
      hasPrivateKey: !!credentials.private_key,
      privateKeyLength: credentials.private_key?.length || 0,
      privateKeyStartsWith: credentials.private_key?.substring(0, 50) || 'N/A'
    });
    
    // Create Google Auth instance with service account credentials
    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/calendar.readonly'],
    });
    
    receptionLogger.logSystem('Google認証初期化完了');
    return auth;
  } catch (error: any) {
    receptionLogger.logError('Google認証初期化失敗', {
      error: error.message,
      hasServiceAccountKey: !!process.env.GOOGLE_SERVICE_ACCOUNT_KEY,
    });
    throw new Error('Google Service Account authentication failed. Check GOOGLE_SERVICE_ACCOUNT_KEY environment variable.');
  }
}

/**
 * Get authenticated Google Calendar client
 */
export function getCalendarClient() {
  try {
    const auth = getGoogleAuth();
    return google.calendar({ 
      version: 'v3', 
      auth 
    });
  } catch (error) {
    console.error('Failed to create Calendar client:', error);
    throw error;
  }
}

/**
 * Validate Google authentication by testing calendar access
 */
export async function validateGoogleAuth(): Promise<boolean> {
  try {
    const calendar = getCalendarClient();
    
    // Test authentication by listing calendars
    await calendar.calendarList.list({
      maxResults: 1,
    });
    
    return true;
  } catch (error) {
    console.error('Google Auth validation failed:', error);
    return false;
  }
}

/**
 * Get meeting room calendar mapping from environment variables
 */
export function getMeetingRoomCalendars(): Record<string, string> {
  const calendarIds = process.env.MEETING_ROOM_CALENDAR_IDS;
  
  if (!calendarIds) {
    receptionLogger.logError('会議室カレンダー設定エラー', {
      error: 'MEETING_ROOM_CALENDAR_IDS environment variable is not set',
    });
    throw new Error('MEETING_ROOM_CALENDAR_IDS environment variable is not set');
  }
  
  const calendars = calendarIds
    .split(',')
    .reduce((acc, id, index) => {
      const roomName = String.fromCharCode(65 + index); // A, B, C...
      acc[roomName] = id.trim();
      return acc;
    }, {} as Record<string, string>);
    
  receptionLogger.logSystem('会議室カレンダー設定読み込み', {
    calendarCount: Object.keys(calendars).length,
    rooms: Object.keys(calendars),
    calendarIds: Object.values(calendars),
  });
  
  return calendars;
}

/**
 * Error handling utility for Google API errors
 */
export function handleGoogleAPIError(error: any): string {
  if (error.code === 401) {
    return 'Google API認証エラーが発生しました。サービスアカウントの設定を確認してください。';
  } else if (error.code === 403) {
    return 'Google Calendar APIへのアクセス権限がありません。カレンダーの共有設定を確認してください。';
  } else if (error.code === 404) {
    return '指定されたカレンダーが見つかりません。カレンダーIDを確認してください。';
  } else if (error.code === 429) {
    return 'APIリクエスト制限に達しました。しばらく待ってから再試行してください。';
  } else {
    return 'システムエラーが発生しました。スタッフをお呼びします。';
  }
}