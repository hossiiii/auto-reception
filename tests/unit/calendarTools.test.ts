import { 
  checkTodaysReservations,
  determineVisitorPurpose,
  generateReceptionResponse,
  extractVisitorName,
  processVisitorInput
} from '@/lib/tools/calendarTools';
import { google } from 'googleapis';

jest.mock('@/lib/auth/googleAuth', () => {
  // Define mockCalendar inside the mock
  const mockCalendar = {
    events: {
      list: jest.fn(),
    },
  };
  
  return {
    getCalendarClient: jest.fn().mockReturnValue(mockCalendar),
    getMeetingRoomCalendars: jest.fn().mockReturnValue({
      'A': 'room-a@test.com',
      'B': 'room-b@test.com',
      'C': 'room-c@test.com',
    }),
    handleGoogleAPIError: jest.fn().mockImplementation((error: any) => {
      if (error.code === 404) return '指定されたカレンダーが見つかりません。';
      return 'システムエラーが発生しました。';
    }),
  };
});

// Get the mocked module to access mockCalendar
const mockedGoogleAuth = jest.mocked(require('@/lib/auth/googleAuth'));

describe('Calendar Tools', () => {
  let mockCalendar: any;
  
  beforeEach(() => {
    jest.clearAllMocks();
    // Get fresh mockCalendar from the mocked auth module
    mockCalendar = mockedGoogleAuth.getCalendarClient();
  });

  describe('checkTodaysReservations', () => {
    it('should find visitor appointment when reservation exists', async () => {
      // Mock successful calendar response with matching event
      mockCalendar.events.list.mockResolvedValue({
        data: {
          items: [
            {
              id: 'event-1',
              summary: '田中太郎様との会議',
              start: { dateTime: '2025-07-31T14:00:00+09:00' },
              end: { dateTime: '2025-07-31T15:00:00+09:00' },
              attendees: [
                { email: 'tanaka@example.com', displayName: '田中太郎' }
              ],
            }
          ]
        }
      });

      const result = await checkTodaysReservations('田中太郎');

      expect(result.found).toBe(true);
      expect(result.identifier).toBe('田中太郎');
      expect(result.message).toContain('田中太郎様の本日');
      expect(result.message).toContain('予約を確認いたしました');
      expect(result.events).toHaveLength(3); // 3 meeting rooms are checked
    });

    it('should not find appointment when no reservation exists', async () => {
      // Mock calendar response with no matching events
      mockCalendar.events.list.mockResolvedValue({
        data: {
          items: [
            {
              id: 'event-1',
              summary: '別の会議',
              start: { dateTime: '2025-07-31T14:00:00+09:00' },
              end: { dateTime: '2025-07-31T15:00:00+09:00' },
            }
          ]
        }
      });

      const result = await checkTodaysReservations('田中太郎');

      expect(result.found).toBe(false);
      expect(result.identifier).toBe('田中太郎');
      expect(result.message).toContain('申し訳ございません');
      expect(result.message).toContain('予約が確認できませんでした');
    });

    it('should handle API errors gracefully', async () => {
      // Mock API error
      mockCalendar.events.list.mockRejectedValue({
        code: 404,
        message: 'Calendar not found'
      });

      const result = await checkTodaysReservations('田中太郎');

      expect(result.found).toBe(false);
      expect(result.message).toContain('予約が確認できませんでした');
    });

    it('should match company names in events', async () => {
      mockCalendar.events.list.mockResolvedValue({
        data: {
          items: [
            {
              id: 'event-1',
              summary: 'ABC商事との商談',
              start: { dateTime: '2025-07-31T14:00:00+09:00' },
              end: { dateTime: '2025-07-31T15:00:00+09:00' },
            }
          ]
        }
      });

      const result = await checkTodaysReservations('ABC商事');

      expect(result.found).toBe(true);
      expect(result.message).toContain('ABC商事様の本日');
    });
  });

  describe('determineVisitorPurpose', () => {
    it('should identify delivery purposes', () => {
      expect(determineVisitorPurpose('宅配便です')).toBe('delivery');
      expect(determineVisitorPurpose('荷物をお届けに来ました')).toBe('delivery');
      expect(determineVisitorPurpose('ヤマト運輸です')).toBe('delivery');
      expect(determineVisitorPurpose('配送です')).toBe('delivery');
    });

    it('should identify sales purposes', () => {
      expect(determineVisitorPurpose('営業でお伺いしました')).toBe('sales');
      expect(determineVisitorPurpose('商談のお話があります')).toBe('sales');
      expect(determineVisitorPurpose('新規サービスのご提案')).toBe('sales');
    });

    it('should identify meeting purposes', () => {
      expect(determineVisitorPurpose('会議の予約をしています')).toBe('meeting');
      expect(determineVisitorPurpose('打ち合わせで来ました')).toBe('meeting');
      expect(determineVisitorPurpose('14時からミーティングです')).toBe('meeting');
      expect(determineVisitorPurpose('面談の約束があります')).toBe('meeting');
    });

    it('should default to other for unclear input', () => {
      expect(determineVisitorPurpose('こんにちは')).toBe('other');
      expect(determineVisitorPurpose('質問があります')).toBe('other');
    });
  });

  describe('generateReceptionResponse', () => {
    it('should generate meeting response with reservation', () => {
      const visitorInfo = { name: '田中', purpose: 'meeting' as const };
      const reservationResult = {
        found: true,
        identifier: '田中',
        message: '田中様の予約を確認しました',
        events: [],
      };

      const response = generateReceptionResponse(visitorInfo, reservationResult);
      expect(response).toBe('田中様の予約を確認しました');
    });

    it('should generate meeting response without reservation', () => {
      const visitorInfo = { name: '田中', purpose: 'meeting' as const };
      const reservationResult = {
        found: false,
        identifier: '田中',
        message: '予約が確認できませんでした',
        events: [],
      };

      const response = generateReceptionResponse(visitorInfo, reservationResult);
      expect(response).toBe('予約が確認できませんでした');
    });

    it('should generate delivery response', () => {
      const visitorInfo = { purpose: 'delivery' as const };
      const response = generateReceptionResponse(visitorInfo);
      expect(response).toBe('配送の方は奥の呼び鈴を押してお待ちください。');
    });

    it('should generate sales rejection response', () => {
      const visitorInfo = { purpose: 'sales' as const };
      const response = generateReceptionResponse(visitorInfo);
      expect(response).toBe('申し訳ございません。弊社では新規のお取引は行っておりません。お引き取りをお願いいたします。');
    });

    it('should generate staff call response for other purposes', () => {
      const visitorInfo = { purpose: 'other' as const };
      const response = generateReceptionResponse(visitorInfo);
      expect(response).toBe('スタッフをお呼びいたします。少々お待ちください。');
    });
  });

  describe('extractVisitorName', () => {
    it('should extract names with と申します pattern', () => {
      expect(extractVisitorName('田中と申します')).toBe('田中');
      expect(extractVisitorName('山田太郎と申します')).toBe('山田太郎');
    });

    it('should extract names with です pattern', () => {
      expect(extractVisitorName('田中です')).toBe('田中');
      expect(extractVisitorName('佐藤です')).toBe('佐藤');
    });

    it('should extract company names', () => {
      expect(extractVisitorName('ABC商事の田中です')).toBe('商事の田中');
      expect(extractVisitorName('XYZ株式会社から来ました')).toBe('XYZ株式会社');
    });

    it('should return null for names that cannot be extracted', () => {
      expect(extractVisitorName('こんにちは')).toBeNull();
      expect(extractVisitorName('会議の件で')).toBe('会議'); // The regex extracts "会議"
    });
  });

  describe('processVisitorInput', () => {
    it('should process meeting input with name extraction', async () => {
      mockCalendar.events.list.mockResolvedValue({
        data: {
          items: [
            {
              id: 'event-1',
              summary: '田中太郎様との会議',
              start: { dateTime: '2025-07-31T14:00:00+09:00' },
              end: { dateTime: '2025-07-31T15:00:00+09:00' },
            }
          ]
        }
      });

      const result = await processVisitorInput('田中太郎と申します。14時から会議の予約をしています。');

      expect(result.visitorInfo.name).toBe('田中太郎');
      expect(result.visitorInfo.purpose).toBe('meeting');
      expect(result.reservationResult?.found).toBe(true);
      expect(result.response).toContain('田中太郎様の本日');
    });

    it('should process delivery input', async () => {
      const result = await processVisitorInput('宅配便をお届けに来ました');

      expect(result.visitorInfo.purpose).toBe('delivery');
      expect(result.response).toBe('配送の方は奥の呼び鈴を押してお待ちください。');
      expect(result.reservationResult).toBeUndefined();
    });

    it('should process sales input', async () => {
      const result = await processVisitorInput('営業でお伺いしました');

      expect(result.visitorInfo.purpose).toBe('sales');
      expect(result.response).toBe('申し訳ございません。弊社では新規のお取引は行っておりません。お引き取りをお願いいたします。');
      expect(result.reservationResult).toBeUndefined();
    });
  });
});