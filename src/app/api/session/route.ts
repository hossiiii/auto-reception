import { NextRequest, NextResponse } from 'next/server';
import { initializeServerLogger } from '@/lib/utils/server-logger';

/**
 * OpenAI API Key Endpoint
 * Provides OpenAI API key for direct WebRTC connection to Realtime API
 */

export async function POST(request: NextRequest) {
  // サーバーログ初期化
  initializeServerLogger();
  
  try {
    // Validate API key
    if (!process.env.OPENAI_API_KEY) {
      console.error('OPENAI_API_KEY environment variable is not set');
      return NextResponse.json(
        { error: 'OpenAI API key not configured' },
        { status: 500 }
      );
    }

    // Return API key for direct WebRTC connection
    return NextResponse.json({
      apiKey: process.env.OPENAI_API_KEY
    });

  } catch (error: any) {
    console.error('API key retrieval error:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error', 
        message: error.message || 'Unknown error occurred' 
      },
      { status: 500 }
    );
  }
}

// Enable CORS for the API endpoint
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