import { getCalendarClient, getMeetingRoomCalendars, handleGoogleAPIError } from '@/lib/auth/googleAuth';
import { receptionLogger } from '@/lib/utils/logger';

/**
 * Types for calendar operations
 */
export interface CalendarEvent {
  id: string;
  summary: string;
  description?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  attendees?: Array<{ 
    email: string; 
    displayName?: string;
    responseStatus?: string;
    organizer?: boolean;
  }>;
  location?: string;
  creator?: { email: string; displayName?: string };
  organizer?: { email: string; displayName?: string };
  attachments?: Array<{ title?: string; fileUrl?: string }>;
}

export interface ReservationCheckResult {
  found: boolean;
  events?: CalendarEvent[];
  identifier: string;
  message: string;
  error?: boolean;
  roomName?: string;
}

export interface VisitorInfo {
  name?: string;
  purpose: 'meeting' | 'delivery' | 'sales' | 'other';
  appointmentTime?: string;
  meetingRoom?: string;
  hostName?: string;
}

/**
 * Check today's reservations for a specific visitor name or company
 * This is the main function used by the AI agent to verify appointments
 */
export async function checkTodaysReservations(visitorIdentifier: string): Promise<ReservationCheckResult> {
  try {
    receptionLogger.logCalendarSearchStart(visitorIdentifier, Object.keys(getMeetingRoomCalendars()));
    
    const calendar = getCalendarClient();
    const roomCalendars = getMeetingRoomCalendars();
    
    // Set time range for today (JST timezone)
    const now = new Date();
    const timeMin = new Date(now);
    timeMin.setHours(0, 0, 0, 0);
    const timeMax = new Date(now);
    timeMax.setHours(23, 59, 59, 999);
    
    receptionLogger.logCalendar('カレンダー検索パラメータ設定', {
      visitorIdentifier,
      timeRange: {
        min: timeMin.toISOString(),
        max: timeMax.toISOString(),
      },
      calendarsCount: Object.keys(roomCalendars).length,
    });
    
    // Search all meeting room calendars
    const allEvents: CalendarEvent[] = [];
    
    for (const [roomName, calendarId] of Object.entries(roomCalendars)) {
      try {
        receptionLogger.logCalendar(`カレンダー${roomName}検索開始`, {
          roomName,
          calendarId,
        });
        
        const response = await calendar.events.list({
          calendarId: calendarId,
          timeMin: timeMin.toISOString(),
          timeMax: timeMax.toISOString(),
          singleEvents: true,
          orderBy: 'startTime',
        });
        
        if (response.data.items) {
          const events = response.data.items.map(event => ({
            id: event.id!,
            summary: event.summary || '',
            description: event.description || undefined,
            start: { 
              dateTime: event.start?.dateTime || undefined,
              date: event.start?.date || undefined 
            },
            end: { 
              dateTime: event.end?.dateTime || undefined,
              date: event.end?.date || undefined 
            },
            attendees: event.attendees?.map(attendee => ({
              email: attendee.email || '',
              displayName: attendee.displayName || undefined,
              responseStatus: attendee.responseStatus || undefined,
              organizer: attendee.organizer || false
            })),
            location: `会議室${roomName}`,
            creator: event.creator ? {
              email: event.creator.email || '',
              displayName: event.creator.displayName || undefined
            } : undefined,
            organizer: event.organizer ? {
              email: event.organizer.email || '',
              displayName: event.organizer.displayName || undefined
            } : undefined,
            attachments: event.attachments?.map(attachment => ({
              title: attachment.title || undefined,
              fileUrl: attachment.fileUrl || undefined
            })) || undefined
          }));
          
          receptionLogger.logCalendar(`カレンダー${roomName}検索完了`, {
            roomName,
            eventsFound: events.length,
            events: events.map(e => ({
              summary: e.summary,
              start: e.start?.dateTime || e.start?.date,
              attendees: e.attendees?.length || 0,
            })),
          });
          
          allEvents.push(...events);
        }
      } catch (error) {
        receptionLogger.logError(`カレンダー${roomName}検索エラー`, {
          roomName,
          calendarId,
          error: error instanceof Error ? error.message : String(error),
        });
        // Continue checking other calendars even if one fails
      }
    }
    
    // Filter events by visitor identifier
    receptionLogger.logAIDecision('🔍 来訪者名でイベントフィルタリング開始', {
      totalEvents: allEvents.length,
      visitorIdentifier,
    });
    
    const matchingEvents = allEvents.filter(event => {
      const summary = event.summary?.toLowerCase() || '';
      const description = event.description?.toLowerCase() || '';
      const identifier = visitorIdentifier.toLowerCase();
      
      // Check if identifier is in meeting title
      const titleMatch = summary.includes(identifier);
      receptionLogger.logAIDecision(`📋 タイトルマッチング: "${event.summary}"`, {
        titleMatch,
        searchTerm: identifier,
        eventTitle: summary
      });
      
      // Check if identifier is in meeting description
      const descriptionMatch = description.includes(identifier);
      if (event.description) {
        receptionLogger.logAIDecision(`📄 説明文マッチング: "${event.description?.substring(0, 100)}..."`, {
          descriptionMatch,
          searchTerm: identifier,
          hasDescription: !!event.description
        });
      }
      
      // Check if identifier matches any attendee name or email
      let attendeeMatch = false;
      let matchedAttendee = null;
      
      if (event.attendees && event.attendees.length > 0) {
        receptionLogger.logAIDecision('👥 参加者マッチング確認中', {
          attendeesCount: event.attendees.length,
          attendees: event.attendees.map(a => ({
            displayName: a.displayName,
            email: a.email
          }))
        });
        
        attendeeMatch = event.attendees.some(attendee => {
          const displayName = attendee.displayName?.toLowerCase() || '';
          const email = attendee.email?.toLowerCase() || '';
          const nameMatch = displayName.includes(identifier);
          const emailMatch = email.includes(identifier);
          
          if (nameMatch || emailMatch) {
            matchedAttendee = {
              displayName: attendee.displayName,
              email: attendee.email,
              nameMatch,
              emailMatch
            };
            return true;
          }
          return false;
        });
        
        if (attendeeMatch) {
          receptionLogger.logAIDecision('✅ 参加者マッチング成功', {
            matchedAttendee,
            eventSummary: event.summary
          });
        }
      } else {
        receptionLogger.logAIDecision('👥 参加者情報なし', {
          eventSummary: event.summary
        });
      }
      
      // Check if identifier matches creator or organizer
      let organizerMatch = false;
      const creatorEmail = event.creator?.email?.toLowerCase() || '';
      const creatorName = event.creator?.displayName?.toLowerCase() || '';
      const organizerEmail = event.organizer?.email?.toLowerCase() || '';
      const organizerName = event.organizer?.displayName?.toLowerCase() || '';
      
      organizerMatch = creatorEmail.includes(identifier) || 
                     creatorName.includes(identifier) ||
                     organizerEmail.includes(identifier) || 
                     organizerName.includes(identifier);
      
      if (organizerMatch) {
        receptionLogger.logAIDecision('✅ 主催者マッチング成功', {
          creator: event.creator,
          organizer: event.organizer,
          searchTerm: identifier
        });
      }
      
      // Check if identifier matches any attachment title
      let attachmentMatch = false;
      if (event.attachments && event.attachments.length > 0) {
        attachmentMatch = event.attachments.some(attachment => {
          const title = attachment.title?.toLowerCase() || '';
          return title.includes(identifier);
        });
        
        if (attachmentMatch) {
          receptionLogger.logAIDecision('📎 添付ファイルマッチング成功', {
            attachments: event.attachments.map(a => a.title),
            searchTerm: identifier
          });
        }
      }
      
      const matched = titleMatch || descriptionMatch || attendeeMatch || organizerMatch || attachmentMatch;
      
      if (matched) {
        const matchTypes = [];
        if (titleMatch) matchTypes.push('タイトル');
        if (descriptionMatch) matchTypes.push('説明文');
        if (attendeeMatch) matchTypes.push('参加者');
        if (organizerMatch) matchTypes.push('主催者');
        if (attachmentMatch) matchTypes.push('添付ファイル');
        
        receptionLogger.logAIDecision('🎯 イベントマッチング成功', {
          eventSummary: event.summary,
          titleMatch,
          descriptionMatch,
          attendeeMatch,
          organizerMatch,
          attachmentMatch,
          matchTypes: matchTypes.join(', ')
        });
      } else {
        receptionLogger.logAIDecision('❌ イベントマッチング失敗', {
          eventSummary: event.summary,
          reason: 'すべての条件で該当なし'
        });
      }
      
      return matched;
    });
    
    receptionLogger.logCalendarSearchResult(visitorIdentifier, matchingEvents.length > 0, matchingEvents);
    
    if (matchingEvents.length > 0) {
      // Found reservation(s)
      receptionLogger.logAIDecision('✅ 予約発見', {
        matchedEventsCount: matchingEvents.length,
        selectedEvent: matchingEvents[0].summary
      });
      
      const event = matchingEvents[0]; // Use first matching event
      const startTime = event.start.dateTime 
        ? new Date(event.start.dateTime).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })
        : '終日';
      
      receptionLogger.logAIDecision('📅 予約詳細確認', {
        eventTitle: event.summary,
        startTime,
        location: event.location,
        attendeesCount: event.attendees?.length || 0
      });
      
      const result = {
        found: true,
        events: matchingEvents,
        identifier: visitorIdentifier,
        roomName: event.location,
        message: `${visitorIdentifier}様の本日${startTime}からの会議室予約を確認いたしました。奥の呼び鈴を押してお待ちください。`
      };
      
      receptionLogger.logResponseGeneration('meeting', true, result.message);
      return result;
    } else {
      // No reservation found
      receptionLogger.logAIDecision('❌ 予約なし', {
        searchedIdentifier: visitorIdentifier,
        totalEventsChecked: allEvents.length,
        reason: 'マッチングするイベントが見つかりませんでした'
      });
      
      const result = {
        found: false,
        identifier: visitorIdentifier,
        message: `申し訳ございません。${visitorIdentifier}様の本日の予約が確認できませんでした。事前予約制となっておりますので、お引き取りをお願いいたします。`
      };
      
      receptionLogger.logResponseGeneration('meeting', false, result.message);
      return result;
    }
    
  } catch (error: any) {
    receptionLogger.logError('カレンダーAPI全体エラー', {
      visitorIdentifier,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    
    return {
      found: false,
      error: true,
      identifier: visitorIdentifier,
      message: handleGoogleAPIError(error)
    };
  }
}

/**
 * Determine visitor purpose based on their input
 */
export function determineVisitorPurpose(visitorInput: string): VisitorInfo['purpose'] {
  receptionLogger.logAIDecision('🎯 用件判定処理開始', { input: visitorInput });
  
  const input = visitorInput.toLowerCase();
  let purpose: VisitorInfo['purpose'] = 'other';
  const matchedKeywords: string[] = [];
  
  // 配送キーワードチェック
  const deliveryKeywords = ['宅配', '配送', '荷物', '配達', '宅急便', 'クロネコ', '佐川', 'ヤマト'];
  receptionLogger.logAIDecision('📦 配送キーワードチェック中', { keywords: deliveryKeywords });
  
  const foundDeliveryKeywords = deliveryKeywords.filter(keyword => {
    if (input.includes(keyword)) {
      matchedKeywords.push(keyword);
      return true;
    }
    return false;
  });
  
  if (foundDeliveryKeywords.length > 0) {
    purpose = 'delivery';
    receptionLogger.logAIDecision('✅ 配送用件と判定', { 
      matchedKeywords: foundDeliveryKeywords 
    });
  }
  
  // 営業キーワードチェック
  const salesKeywords = ['営業', '販売', '商談', '提案', 'サービス', '新規'];
  receptionLogger.logAIDecision('💼 営業キーワードチェック中', { keywords: salesKeywords });
  
  const foundSalesKeywords = salesKeywords.filter(keyword => {
    if (input.includes(keyword)) {
      matchedKeywords.push(keyword);
      return true;
    }
    return false;
  });
  
  if (foundSalesKeywords.length > 0) {
    purpose = 'sales';
    receptionLogger.logAIDecision('✅ 営業用件と判定', { 
      matchedKeywords: foundSalesKeywords 
    });
  }
  
  // 会議キーワードチェック
  const meetingKeywords = ['会議', '打ち合わせ', 'ミーティング', '面談', 'アポ', '予約'];
  receptionLogger.logAIDecision('🤝 会議キーワードチェック中', { keywords: meetingKeywords });
  
  const foundMeetingKeywords = meetingKeywords.filter(keyword => {
    if (input.includes(keyword)) {
      matchedKeywords.push(keyword);
      return true;
    }
    return false;
  });
  
  if (foundMeetingKeywords.length > 0) {
    purpose = 'meeting';
    receptionLogger.logAIDecision('✅ 会議用件と判定', { 
      matchedKeywords: foundMeetingKeywords 
    });
  }
  
  if (purpose === 'other') {
    receptionLogger.logAIDecision('❓ その他用件と判定', { 
      reason: 'いずれのキーワードにもマッチしませんでした' 
    });
  }
  
  receptionLogger.logPurposeClassification(visitorInput, purpose);
  
  return purpose;
}

/**
 * Generate appropriate response based on visitor purpose and reservation status
 */
export function generateReceptionResponse(
  visitorInfo: VisitorInfo,
  reservationResult?: ReservationCheckResult
): string {
  receptionLogger.logAIDecision('💬 最終応答生成開始', {
    purpose: visitorInfo.purpose,
    hasReservationResult: !!reservationResult,
    reservationFound: reservationResult?.found || false
  });
  
  const { purpose } = visitorInfo;
  let response: string = '';
  
  switch (purpose) {
    case 'meeting':
      receptionLogger.logAIDecision('🤝 会議用件の応答生成', {
        hasReservation: reservationResult?.found || false
      });
      if (reservationResult?.found) {
        response = reservationResult.message;
        receptionLogger.logAIDecision('✅ 予約あり応答', { response });
      } else {
        response = reservationResult?.message || '申し訳ございません。事前予約制となっております。お引き取りをお願いいたします。';
        receptionLogger.logAIDecision('❌ 予約なし応答', { response });
      }
      break;
      
    case 'delivery':
      response = '配送の方は奥の呼び鈴を押してお待ちください。';
      receptionLogger.logAIDecision('📦 配送用件応答', { response });
      break;
      
    case 'sales':
      response = '申し訳ございません。弊社では新規のお取引は行っておりません。お引き取りをお願いいたします。';
      receptionLogger.logAIDecision('💼 営業用件応答', { response });
      break;
      
    case 'other':
    default:
      if (reservationResult?.error) {
        response = reservationResult.message;
        receptionLogger.logAIDecision('❗ エラー時応答', { response });
      } else {
        response = 'スタッフをお呼びいたします。少々お待ちください。';
        receptionLogger.logAIDecision('❓ その他用件応答', { response });
      }
      break;
  }
  
  receptionLogger.logAIDecision('🎬 最終応答決定', {
    purpose,
    finalResponse: response
  });
  
  return response;
}

/**
 * Extract visitor name from input text
 */
export function extractVisitorName(input: string): string | null {
  receptionLogger.logAIDecision('🔍 名前抽出処理開始', { input });
  
  const patterns = [
    // First try exact patterns for "と申します" and "です"
    /([A-Za-z\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]+)と申します/,
    /([A-Za-z\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]+)です/,
    // Then try Japanese-only patterns
    /([一-龯ぁ-ん]+)と申します/,
    /([一-龯ぁ-ん]+)です/,
    // Avoid the problematic "の" pattern that was matching "会議の予約"
  ];
  
  let extractedName: string | null = null;
  let matchedPattern: string | null = null;
  
  // 個人名のパターンマッチング
  for (let i = 0; i < patterns.length; i++) {
    const pattern = patterns[i];
    const match = input.match(pattern);
    if (match) {
      extractedName = match[1].trim();
      
      // Filter out common words that shouldn't be names
      const commonWords = ['会議', '打ち合わせ', 'ミーティング', '予約', '約束', '面談'];
      if (commonWords.includes(extractedName)) {
        receptionLogger.logAIDecision('❌ 一般用語を除外', {
          word: extractedName,
          reason: '名前ではない一般用語'
        });
        continue;
      }
      
      matchedPattern = `個人名パターン${i + 1}`;
      receptionLogger.logAIDecision('✅ 個人名マッチング成功', {
        pattern: matchedPattern,
        extractedName,
        matchedText: match[0]
      });
      break;
    }
  }
  
  // 個人名が見つからない場合は会社名を検索
  if (!extractedName) {
    receptionLogger.logAIDecision('🏢 会社名パターン検索開始');
    const companyPatterns = [
      /([一-龯ぁ-んA-Za-z0-9]+)([会社|株式会社|有限会社|合同会社|商事|グループ|コーポレーション])/,
      /([A-Za-z0-9]+)([会社|株式会社])/,
    ];
    
    for (let i = 0; i < companyPatterns.length; i++) {
      const pattern = companyPatterns[i];
      const match = input.match(pattern);
      if (match) {
        extractedName = match[1] + match[2];
        matchedPattern = `会社名パターン${i + 1}`;
        receptionLogger.logAIDecision('✅ 会社名マッチング成功', {
          pattern: matchedPattern,
          extractedName,
          matchedText: match[0]
        });
        break;
      }
    }
  }
  
  if (!extractedName) {
    receptionLogger.logAIDecision('❌ 名前抽出失敗', { 
      input,
      reason: '該当するパターンが見つかりませんでした'
    });
  }
  
  receptionLogger.logNameExtraction(input, extractedName);
  
  return extractedName;
}

/**
 * Process visitor input and provide appropriate response
 */
export async function processVisitorInput(input: string): Promise<{
  visitorInfo: VisitorInfo;
  response: string;
  reservationResult?: ReservationCheckResult;
}> {
  receptionLogger.logConversationStart(input);
  
  // Extract visitor name/company
  const visitorName = extractVisitorName(input);
  
  // Determine purpose
  const purpose = determineVisitorPurpose(input);
  
  const visitorInfo: VisitorInfo = {
    name: visitorName || undefined,
    purpose,
  };
  
  receptionLogger.logAIDecision('来訪者情報統合', {
    visitorInfo,
    hasName: !!visitorName,
  });
  
  let reservationResult: ReservationCheckResult | undefined;
  
  // Check reservation only for meetings
  if (purpose === 'meeting' && visitorName) {
    receptionLogger.logAIDecision('📅 カレンダー確認実行判定', {
      reason: '会議用件かつ来訪者名が抽出できました',
      visitorName,
      purpose,
    });
    receptionLogger.logConversation('会議予約の確認開始', {
      visitorName,
      purpose,
    });
    reservationResult = await checkTodaysReservations(visitorName);
  } else if (purpose === 'meeting' && !visitorName) {
    receptionLogger.logAIDecision('⏭️ カレンダー確認スキップ', {
      reason: '会議用件ですが来訪者名が抽出できませんでした',
      purpose,
      hasName: false
    });
  } else {
    receptionLogger.logAIDecision('⏭️ カレンダー確認スキップ', {
      reason: '会議以外の用件です',
      purpose,
      hasName: !!visitorName
    });
  }
  
  // Generate response
  const response = generateReceptionResponse(visitorInfo, reservationResult);
  
  receptionLogger.logConversation('最終応答生成完了', {
    visitorInfo,
    reservationFound: reservationResult?.found || false,
    finalResponse: response,
  });
  
  return {
    visitorInfo,
    response,
    reservationResult,
  };
}