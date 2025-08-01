import { NextRequest, NextResponse } from 'next/server';
import { processVisitorInput } from '@/lib/tools/calendarTools';
import { receptionLogger } from '@/lib/utils/logger';
import { initializeServerLogger } from '@/lib/utils/server-logger';

/**
 * Supervisor Agent Response Endpoint
 * Handles complex processing like calendar checks while the realtime agent 
 * provides immediate voice responses to keep the conversation flowing
 */

export async function POST(request: NextRequest) {
  // サーバーログ初期化
  initializeServerLogger();
  
  try {
    const { visitor_input, session_id } = await request.json();

    if (!visitor_input) {
      receptionLogger.logError('API呼び出しエラー', {
        error: 'visitor_input is required',
        body: { visitor_input, session_id }
      });
      return NextResponse.json(
        { error: 'visitor_input is required' },
        { status: 400 }
      );
    }

    receptionLogger.logSystem('API応答処理開始', {
      visitorInput: visitor_input,
      sessionId: session_id,
      inputLength: visitor_input.length,
    });

    // Process the visitor input using calendar tools
    const result = await processVisitorInput(visitor_input);
    
    const actionRequired = getRequiredAction(result.visitorInfo.purpose, result.reservationResult?.found);
    
    const response = {
      success: true,
      visitor_info: result.visitorInfo,
      response_message: result.response,
      reservation_found: result.reservationResult?.found || false,
      reservation_details: result.reservationResult,
      action_required: actionRequired,
      session_id,
    };

    receptionLogger.logSystem('API応答処理完了', {
      visitorInfo: result.visitorInfo,
      reservationFound: result.reservationResult?.found || false,
      actionRequired,
      responseLength: result.response.length,
    });

    // Return structured response for the realtime agent
    return NextResponse.json(response);

  } catch (error: any) {
    receptionLogger.logError('API応答処理エラー', {
      error: error.message,
      stack: error.stack,
      name: error.name,
    });
    
    return NextResponse.json({
      success: false,
      error: 'システムエラーが発生しました。スタッフをお呼びします。',
      response_message: 'システムエラーが発生しました。スタッフをお呼びします。',
      action_required: 'call_staff',
    }, { status: 500 });
  }
}

/**
 * Determine what action should be taken based on visitor purpose and reservation status
 */
function getRequiredAction(
  purpose: string, 
  reservationFound?: boolean
): 'guide_entrance' | 'request_appointment' | 'call_staff' | 'end_interaction' {
  
  switch (purpose) {
    case 'meeting':
      return reservationFound ? 'guide_entrance' : 'request_appointment';
    
    case 'delivery':
      return 'guide_entrance';
    
    case 'sales':
      return 'end_interaction';
    
    case 'other':
    default:
      return 'call_staff';
  }
}

// Enable CORS
export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}