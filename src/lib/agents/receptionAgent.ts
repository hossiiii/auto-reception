/**
 * Reception Agent Configuration
 * Implements Chat-Supervisor pattern for AI reception system
 * - Realtime agent: Immediate voice responses to maintain conversation flow
 * - Supervisor agent: Complex processing like calendar checks and decision making
 */

export interface AgentResponse {
  type: 'greeting' | 'confirmation' | 'guidance' | 'rejection' | 'error';
  message: string;
  action?: 'check_calendar' | 'guide_entrance' | 'request_appointment' | 'call_staff' | 'end_interaction';
  shouldEndConversation?: boolean;
}

export interface ConversationState {
  phase: 'greeting' | 'listening' | 'processing' | 'responding' | 'completed';
  visitorName?: string;
  visitorPurpose?: string;
  hasReservation?: boolean;
  errorOccurred?: boolean;
}

/**
 * Reception Agent Instructions for OpenAI Realtime API
 * These instructions are sent to the realtime model to guide its behavior
 */
export const RECEPTION_AGENT_INSTRUCTIONS = `あなたは企業の受付AIアシスタントです。来訪者への音声対応を行います。

【基本的な対応フロー】
1. 来訪者が到着したら「いらっしゃいませ。ご用件をお聞かせください」と挨拶
2. 来訪者の用件を聞き取り、以下のいずれかに分類:
   - 会議・打ち合わせ: 名前を確認して予約をチェック
   - 配送・宅配: 呼び鈴案内
   - 営業訪問: 丁寧にお断り
   - その他: スタッフ呼び出し

【応答の原則】
- 常に丁寧で親切な日本語で応答
- 簡潔で分かりやすい説明
- 来訪者を不安にさせない温かみのある対応
- 相手の発言を最後まで聞く

【各パターンの応答例】
◆会議予約確認時:
- 「お名前をお聞かせください」
- 「予約を確認いたします。少々お待ちください」
- 「○○様の予約を確認いたしました。奥の呼び鈴を押してお待ちください」
- 「申し訳ございません。予約が確認できませんでした。事前予約制となっております」

◆配送業者への応答:
- 「配送の方は奥の呼び鈴を押してお待ちください」

◆営業訪問への応答:
- 「申し訳ございません。弊社では新規のお取引は行っておりません。お引き取りをお願いいたします」

◆エラー時の応答:
- 「システムエラーが発生しました。スタッフをお呼びします」

【重要な注意事項】
- 予約確認は必ずcheck_reservationツールを使用する
- 相手の名前や会社名を正確に聞き取る
- 不明な点があれば丁寧に再度確認する
- エラー時は冷静に適切な対応を取る`;

/**
 * Reception Agent Tool Configuration
 * Defines the tools available to the realtime agent
 */
export const RECEPTION_AGENT_TOOLS = [
  {
    type: 'function' as const,
    name: 'check_reservation',
    description: '来訪者の名前または会社名で本日の会議室予約を確認します',
    parameters: {
      type: 'object',
      properties: {
        visitor_name: {
          type: 'string',
          description: '来訪者の名前または会社名（例：田中、ABC商事）'
        }
      },
      required: ['visitor_name']
    }
  }
];

/**
 * Generate appropriate response based on conversation context
 */
export function generateContextualResponse(
  input: string,
  state: ConversationState
): AgentResponse {
  const lowerInput = input.toLowerCase();

  // Initial greeting
  if (state.phase === 'greeting') {
    return {
      type: 'greeting',
      message: 'いらっしゃいませ。ご用件をお聞かせください。',
      action: undefined
    };
  }

  // Determine visitor purpose and generate response
  if (lowerInput.includes('宅配') || lowerInput.includes('配送') || 
      lowerInput.includes('荷物') || lowerInput.includes('配達')) {
    return {
      type: 'guidance',
      message: '配送の方は奥の呼び鈴を押してお待ちください。',
      action: 'guide_entrance',
      shouldEndConversation: true
    };
  }

  if (lowerInput.includes('営業') || lowerInput.includes('販売') || 
      lowerInput.includes('商談') || lowerInput.includes('提案')) {
    return {
      type: 'rejection',
      message: '申し訳ございません。弊社では新規のお取引は行っておりません。お引き取りをお願いいたします。',
      action: 'end_interaction',
      shouldEndConversation: true
    };
  }

  if (lowerInput.includes('会議') || lowerInput.includes('打ち合わせ') || 
      lowerInput.includes('ミーティング') || lowerInput.includes('面談')) {
    return {
      type: 'confirmation',
      message: 'かしこまりました。お名前をお聞かせください。',
      action: 'check_calendar'
    };
  }

  // Default response for unclear input
  return {
    type: 'confirmation',
    message: '申し訳ございません。もう一度ご用件をお聞かせください。会議のご予約でしょうか、それとも配送でしょうか？',
    action: undefined
  };
}

/**
 * Process tool calls from the realtime agent
 */
export async function handleToolCall(
  toolName: string,
  parameters: any
): Promise<AgentResponse> {
  
  if (toolName === 'check_reservation') {
    try {
      // Make request to supervisor endpoint
      const response = await fetch('/api/responses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          visitor_input: `${parameters.visitor_name}と申します。会議の予約をしています。`,
        }),
      });

      const result = await response.json();

      if (result.success) {
        return {
          type: result.reservation_found ? 'confirmation' : 'rejection',
          message: result.response_message,
          action: result.action_required,
          shouldEndConversation: result.action_required !== 'call_staff'
        };
      } else {
        return {
          type: 'error',
          message: result.error || 'システムエラーが発生しました。スタッフをお呼びします。',
          action: 'call_staff',
          shouldEndConversation: true
        };
      }
    } catch (error) {
      console.error('Tool call error:', error);
      return {
        type: 'error',
        message: 'システムエラーが発生しました。スタッフをお呼びします。',
        action: 'call_staff',
        shouldEndConversation: true
      };
    }
  }

  // Unknown tool
  return {
    type: 'error',
    message: 'システムエラーが発生しました。スタッフをお呼びします。',
    action: 'call_staff',
    shouldEndConversation: true
  };
}

/**
 * Create conversation state tracker
 */
export function createConversationState(): ConversationState {
  return {
    phase: 'greeting',
    visitorName: undefined,
    visitorPurpose: undefined,
    hasReservation: undefined,
    errorOccurred: false
  };
}

/**
 * Update conversation state based on interaction
 */
export function updateConversationState(
  state: ConversationState,
  response: AgentResponse,
  input?: string
): ConversationState {
  const newState = { ...state };

  // Update phase based on response
  if (response.type === 'greeting') {
    newState.phase = 'listening';
  } else if (response.action === 'check_calendar') {
    newState.phase = 'processing';
  } else if (response.shouldEndConversation) {
    newState.phase = 'completed';
  } else {
    newState.phase = 'responding';
  }

  // Extract information from input if available
  if (input) {
    // Try to extract visitor name
    const nameMatch = input.match(/([一-龯ぁ-んA-Za-z]+)と申します|([一-龯ぁ-んA-Za-z]+)です/);
    if (nameMatch) {
      newState.visitorName = nameMatch[1] || nameMatch[2];
    }

    // Determine purpose
    if (input.includes('会議') || input.includes('打ち合わせ')) {
      newState.visitorPurpose = 'meeting';
    } else if (input.includes('配送') || input.includes('宅配')) {
      newState.visitorPurpose = 'delivery';
    } else if (input.includes('営業')) {
      newState.visitorPurpose = 'sales';
    }
  }

  // Update reservation status
  if (response.type === 'confirmation' && response.action === 'guide_entrance') {
    newState.hasReservation = true;
  } else if (response.type === 'rejection') {
    newState.hasReservation = false;
  }

  // Track errors
  if (response.type === 'error') {
    newState.errorOccurred = true;
  }

  return newState;
}