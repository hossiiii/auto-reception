import {
  generateContextualResponse,
  handleToolCall,
  createConversationState,
  updateConversationState,
  RECEPTION_AGENT_INSTRUCTIONS,
  RECEPTION_AGENT_TOOLS
} from '@/lib/agents/receptionAgent';

// Mock fetch for API calls
global.fetch = jest.fn();

describe('Reception Agent', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('generateContextualResponse', () => {
    it('should generate greeting response for initial phase', () => {
      const state = createConversationState();
      const response = generateContextualResponse('', state);

      expect(response.type).toBe('greeting');
      expect(response.message).toBe('いらっしゃいませ。ご用件をお聞かせください。');
    });

    it('should generate delivery guidance response', () => {
      const state = { ...createConversationState(), phase: 'listening' as const };
      const response = generateContextualResponse('宅配便です', state);

      expect(response.type).toBe('guidance');
      expect(response.message).toBe('配送の方は奥の呼び鈴を押してお待ちください。');
      expect(response.action).toBe('guide_entrance');
      expect(response.shouldEndConversation).toBe(true);
    });

    it('should generate sales rejection response', () => {
      const state = { ...createConversationState(), phase: 'listening' as const };
      const response = generateContextualResponse('営業でお伺いしました', state);

      expect(response.type).toBe('rejection');
      expect(response.message).toBe('申し訳ございません。弊社では新規のお取引は行っておりません。お引き取りをお願いいたします。');
      expect(response.action).toBe('end_interaction');
      expect(response.shouldEndConversation).toBe(true);
    });

    it('should generate meeting confirmation response', () => {
      const state = { ...createConversationState(), phase: 'listening' as const };
      const response = generateContextualResponse('会議の予約をしています', state);

      expect(response.type).toBe('confirmation');
      expect(response.message).toBe('かしこまりました。お名前をお聞かせください。');
      expect(response.action).toBe('check_calendar');
    });

    it('should handle unclear input', () => {
      const state = { ...createConversationState(), phase: 'listening' as const };
      const response = generateContextualResponse('こんにちは', state);

      expect(response.type).toBe('confirmation');
      expect(response.message).toContain('もう一度ご用件をお聞かせください');
    });
  });

  describe('handleToolCall', () => {
    it('should handle successful reservation check', async () => {
      const mockResponse = {
        success: true,
        reservation_found: true,
        response_message: '田中様の予約を確認いたしました。',
        action_required: 'guide_entrance'
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        json: () => Promise.resolve(mockResponse)
      });

      const result = await handleToolCall('check_reservation', { visitor_name: '田中太郎' });

      expect(result.type).toBe('confirmation');
      expect(result.message).toBe('田中様の予約を確認いたしました。');
      expect(result.action).toBe('guide_entrance');
      expect(result.shouldEndConversation).toBe(true);
    });

    it('should handle reservation not found', async () => {
      const mockResponse = {
        success: true,
        reservation_found: false,
        response_message: '予約が確認できませんでした。',
        action_required: 'request_appointment'
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        json: () => Promise.resolve(mockResponse)
      });

      const result = await handleToolCall('check_reservation', { visitor_name: '田中太郎' });

      expect(result.type).toBe('rejection');
      expect(result.message).toBe('予約が確認できませんでした。');
      expect(result.action).toBe('request_appointment');
    });

    it('should handle API errors', async () => {
      const mockResponse = {
        success: false,
        error: 'カレンダー接続エラー'
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        json: () => Promise.resolve(mockResponse)
      });

      const result = await handleToolCall('check_reservation', { visitor_name: '田中太郎' });

      expect(result.type).toBe('error');
      expect(result.message).toBe('カレンダー接続エラー');
      expect(result.action).toBe('call_staff');
      expect(result.shouldEndConversation).toBe(true);
    });

    it('should handle network errors', async () => {
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));

      const result = await handleToolCall('check_reservation', { visitor_name: '田中太郎' });

      expect(result.type).toBe('error');
      expect(result.message).toBe('システムエラーが発生しました。スタッフをお呼びします。');
      expect(result.action).toBe('call_staff');
      expect(result.shouldEndConversation).toBe(true);
    });

    it('should handle unknown tool calls', async () => {
      const result = await handleToolCall('unknown_tool', {});

      expect(result.type).toBe('error');
      expect(result.message).toBe('システムエラーが発生しました。スタッフをお呼びします。');
      expect(result.action).toBe('call_staff');
      expect(result.shouldEndConversation).toBe(true);
    });
  });

  describe('createConversationState', () => {
    it('should create initial conversation state', () => {
      const state = createConversationState();

      expect(state.phase).toBe('greeting');
      expect(state.visitorName).toBeUndefined();
      expect(state.visitorPurpose).toBeUndefined();
      expect(state.hasReservation).toBeUndefined();
      expect(state.errorOccurred).toBe(false);
    });
  });

  describe('updateConversationState', () => {
    it('should update state after greeting', () => {
      const initialState = createConversationState();
      const response = { type: 'greeting' as const, message: 'Hello' };
      
      const updatedState = updateConversationState(initialState, response);

      expect(updatedState.phase).toBe('listening');
    });

    it('should update state after calendar check action', () => {
      const initialState = { ...createConversationState(), phase: 'listening' as const };
      const response = { type: 'confirmation' as const, message: 'Checking...', action: 'check_calendar' as const };
      
      const updatedState = updateConversationState(initialState, response);

      expect(updatedState.phase).toBe('processing');
    });

    it('should complete conversation when shouldEndConversation is true', () => {
      const initialState = { ...createConversationState(), phase: 'processing' as const };
      const response = { 
        type: 'confirmation' as const, 
        message: 'Done', 
        shouldEndConversation: true,
        action: 'guide_entrance' as const
      };
      
      const updatedState = updateConversationState(initialState, response);

      expect(updatedState.phase).toBe('completed');
    });

    it('should extract visitor name from input', () => {
      const initialState = createConversationState();
      const response = { type: 'confirmation' as const, message: 'OK' };
      const input = '田中太郎と申します';
      
      const updatedState = updateConversationState(initialState, response, input);

      expect(updatedState.visitorName).toBe('田中太郎');
    });

    it('should determine visitor purpose from input', () => {
      const initialState = createConversationState();
      const response = { type: 'confirmation' as const, message: 'OK' };
      const input = '会議の予約をしています';
      
      const updatedState = updateConversationState(initialState, response, input);

      expect(updatedState.visitorPurpose).toBe('meeting');
    });

    it('should update reservation status based on response', () => {
      const initialState = createConversationState();
      const confirmationResponse = { 
        type: 'confirmation' as const, 
        message: 'Found', 
        action: 'guide_entrance' as const 
      };
      
      const updatedState = updateConversationState(initialState, confirmationResponse);

      expect(updatedState.hasReservation).toBe(true);
    });

    it('should track errors', () => {
      const initialState = createConversationState();
      const errorResponse = { type: 'error' as const, message: 'Error occurred' };
      
      const updatedState = updateConversationState(initialState, errorResponse);

      expect(updatedState.errorOccurred).toBe(true);
    });
  });

  describe('RECEPTION_AGENT_INSTRUCTIONS', () => {
    it('should contain proper Japanese instructions', () => {
      expect(RECEPTION_AGENT_INSTRUCTIONS).toContain('受付AIアシスタント');
      expect(RECEPTION_AGENT_INSTRUCTIONS).toContain('いらっしゃいませ');
      expect(RECEPTION_AGENT_INSTRUCTIONS).toContain('会議・打ち合わせ');
      expect(RECEPTION_AGENT_INSTRUCTIONS).toContain('配送・宅配');
      expect(RECEPTION_AGENT_INSTRUCTIONS).toContain('営業訪問');
    });

    it('should include error handling instructions', () => {
      expect(RECEPTION_AGENT_INSTRUCTIONS).toContain('システムエラー');
      expect(RECEPTION_AGENT_INSTRUCTIONS).toContain('スタッフをお呼びします');
    });
  });

  describe('RECEPTION_AGENT_TOOLS', () => {
    it('should have correct tool configuration', () => {
      expect(RECEPTION_AGENT_TOOLS).toHaveLength(1);
      
      const checkReservationTool = RECEPTION_AGENT_TOOLS[0];
      expect(checkReservationTool.name).toBe('check_reservation');
      expect(checkReservationTool.type).toBe('function');
      expect(checkReservationTool.description).toContain('会議室予約を確認');
      expect(checkReservationTool.parameters.required).toContain('visitor_name');
    });
  });
});