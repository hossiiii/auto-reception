'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import VoiceIndicator from '@/components/VoiceIndicator';
import StatusDisplay, { StatusType } from '@/components/StatusDisplay';
import { 
  OpenAIRealtimeConnection, 
  createRealtimeConnection, 
  isWebRTCSupported,
  SessionInfo 
} from '@/lib/utils/webrtc';
import { 
  ConversationState, 
  createConversationState, 
  updateConversationState,
  RECEPTION_AGENT_INSTRUCTIONS
} from '@/lib/agents/receptionAgent';
import { receptionLogger } from '@/lib/utils/logger';

export default function ReceptionPage() {
  const router = useRouter();
  const [status, setStatus] = useState<StatusType>('connecting');
  const [message, setMessage] = useState<string>('');
  const [conversationState, setConversationState] = useState<ConversationState>(createConversationState());
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [error, setError] = useState<string>('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const connectionRef = useRef<OpenAIRealtimeConnection | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number>();
  const isInitializingRef = useRef<boolean>(false);

  // Initialize reception system
  useEffect(() => {
    initializeReception();
    
    return () => {
      cleanup();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const initializeReception = async () => {
    try {
      // Prevent double initialization - stronger guard for React StrictMode
      if (connectionRef.current || isInitializingRef.current) {
        receptionLogger.logSystem('初期化スキップ', {
          reason: '既に接続または初期化中',
          hasConnection: !!connectionRef.current,
          isInitializing: isInitializingRef.current,
        });
        return;
      }
      
      isInitializingRef.current = true;
      receptionLogger.logSystem('受付システム初期化開始');

      // Check WebRTC support
      if (!isWebRTCSupported()) {
        throw new Error('このブラウザはWebRTCをサポートしていません。Chrome、Firefox、Safariをご利用ください。');
      }

      receptionLogger.logWebRTC('WebRTCサポート確認完了');
      setStatus('connecting');
      setMessage('AIシステムに接続中...');

      // Get OpenAI API key from environment
      receptionLogger.logSystem('APIキー取得開始');
      const apiKeyResponse = await fetch('/api/session', { 
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!apiKeyResponse.ok) {
        const errorData = await apiKeyResponse.text();
        receptionLogger.logError('APIキー取得失敗', {
          status: apiKeyResponse.status,
          statusText: apiKeyResponse.statusText,
          errorData,
        });
        throw new Error(`API key取得に失敗しました: ${errorData}`);
      }

      const { apiKey } = await apiKeyResponse.json();
      receptionLogger.logSystem('APIキー取得完了', {
        hasApiKey: !!apiKey,
        keyLength: apiKey ? apiKey.length : 0,
      });

      // Create WebRTC connection with direct API key
      receptionLogger.logWebRTC('WebRTC接続作成開始');
      const connection = await createRealtimeConnection(apiKey, {
        onConnectionStateChange: handleConnectionStateChange,
        onTranscriptReceived: handleTranscriptReceived,
        onError: handleConnectionError,
        onReconnectNeeded: handleReconnectNeeded,
      });

      connectionRef.current = connection;
      receptionLogger.logWebRTC('WebRTC接続作成完了');

      // Initialize audio monitoring
      receptionLogger.logSystem('音声モニタリング初期化開始');
      await initializeAudioMonitoring();

      setStatus('listening');
      setMessage('ご用件をお聞かせください');
      
      // Start with greeting
      receptionLogger.logConversation('挨拶開始');
      playGreeting();
      
      isInitializingRef.current = false;
      receptionLogger.logSystem('受付システム初期化完了');

    } catch (error: any) {
      receptionLogger.logError('受付システム初期化失敗', {
        message: error.message,
        stack: error.stack,
        name: error.name,
      });
      setStatus('error');
      setError(error.message || 'システムの初期化に失敗しました');
      setMessage('システムエラーが発生しました');
      isInitializingRef.current = false;
    }
  };

  const initializeAudioMonitoring = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioContextRef.current = new AudioContext();
      analyserRef.current = audioContextRef.current.createAnalyser();
      
      const source = audioContextRef.current.createMediaStreamSource(stream);
      source.connect(analyserRef.current);
      
      analyserRef.current.fftSize = 256;
      startVoiceLevelMonitoring();
      
    } catch (error) {
      console.error('Audio monitoring setup failed:', error);
    }
  };

  const startVoiceLevelMonitoring = () => {
    if (!analyserRef.current) return;

    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
    
    const updateVoiceLevel = () => {
      if (analyserRef.current) {
        analyserRef.current.getByteFrequencyData(dataArray);
        
        // Calculate average volume
        const average = dataArray.reduce((sum, value) => sum + value, 0) / dataArray.length;
        const level = Math.min(100, (average / 255) * 100);
        
        setVoiceLevel(level);
        
        // Update listening state based on voice level
        setIsListening(level > 10 && status === 'listening');
      }
      
      animationFrameRef.current = requestAnimationFrame(updateVoiceLevel);
    };
    
    updateVoiceLevel();
  };

  const playGreeting = () => {
    setIsSpeaking(true);
    setMessage('いらっしゃいませ。ご用件をお聞かせください。');
    
    // Greeting will be played automatically by the AI
    setTimeout(() => {
      setIsSpeaking(false);
      setIsListening(true);
    }, 3000);
  };

  const handleConnectionStateChange = (state: RTCPeerConnectionState) => {
    console.log('Connection state changed:', state);
    
    switch (state) {
      case 'connected':
        setStatus('listening');
        setMessage('接続完了。ご用件をお聞かせください。');
        break;
      case 'disconnected':
      case 'failed':
        setStatus('error');
        setError('接続が失敗しました');
        setMessage('再接続を試行中...');
        break;
    }
  };

  const handleTranscriptReceived = async (transcript: string) => {
    receptionLogger.logConversation('音声認識結果受信', {
      transcript,
      length: transcript.length,
    });
    
    setIsListening(false);
    setStatus('processing');
    setMessage('処理中...');
    
    try {
      // Process the transcript through the supervisor agent
      receptionLogger.logSystem('API応答処理開始', {
        transcript,
        hasConnection: !!connectionRef.current,
      });
      
      const response = await fetch('/api/responses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          visitor_input: transcript,
          session_id: connectionRef.current ? 'current' : undefined,
        }),
      });

      const result = await response.json();
      
      receptionLogger.logSystem('API応答受信', {
        success: result.success,
        reservationFound: result.reservation_found,
        actionRequired: result.action_required,
        responseMessage: result.response_message,
      });
      
      if (result.success) {
        setStatus('responding');
        setIsSpeaking(true);
        setMessage(result.response_message);
        
        // Update conversation state
        const newState = updateConversationState(
          conversationState,
          {
            type: result.reservation_found ? 'confirmation' : 'rejection',
            message: result.response_message,
            action: result.action_required,
            shouldEndConversation: result.action_required !== 'call_staff'
          },
          transcript
        );
        
        setConversationState(newState);
        
        // Handle conversation completion
        receptionLogger.logConversation('会話フロー決定', {
          actionRequired: result.action_required,
          nextStep: result.action_required === 'end_interaction' ? 'complete' :
                   result.action_required === 'guide_entrance' ? 'complete' :
                   result.action_required === 'call_staff' ? 'call_staff' : 'continue'
        });
        
        if (result.action_required === 'end_interaction' || 
            result.action_required === 'guide_entrance') {
          setTimeout(() => {
            completeConversation();
          }, 5000);
        } else if (result.action_required === 'call_staff') {
          setTimeout(() => {
            setStatus('complete');
            setMessage('スタッフを呼び出しました。少々お待ちください。');
          }, 3000);
        } else {
          // Continue listening
          setTimeout(() => {
            setIsSpeaking(false);
            setStatus('listening');
            setMessage('他にご不明な点はございますか？');
          }, 3000);
        }
        
      } else {
        receptionLogger.logError('API応答エラー', {
          result,
          transcript,
        });
        throw new Error(result.error || '処理に失敗しました');
      }
      
    } catch (error: any) {
      receptionLogger.logError('音声認識処理失敗', {
        transcript,
        error: error.message,
        stack: error.stack,
      });
      setStatus('error');
      setError(error.message);
      setMessage('システムエラーが発生しました。スタッフをお呼びします。');
    }
  };

  const handleConnectionError = (error: Error) => {
    console.error('Connection error:', error);
    setStatus('error');
    setError(error.message);
    setMessage('接続エラーが発生しました');
  };

  const handleReconnectNeeded = () => {
    setStatus('connecting');
    setMessage('再接続中...');
    initializeReception();
  };


  const completeConversation = () => {
    setStatus('complete');
    setIsSpeaking(false);
    setIsListening(false);
    setMessage('ご案内完了いたしました。ありがとうございました。');
    
    // Return to home after 5 seconds
    setTimeout(() => {
      router.push('/');
    }, 5000);
  };

  const handleRetry = () => {
    setError('');
    initializeReception();
  };

  const handleGoHome = () => {
    router.push('/');
  };

  const cleanup = () => {
    // Stop animation frame
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    
    // Close WebRTC connection
    if (connectionRef.current) {
      connectionRef.current.disconnect();
      connectionRef.current = null;
    }
    
    // Close audio context
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    
    // Reset initialization flag
    isInitializingRef.current = false;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white flex flex-col items-center justify-center p-8">
      {/* Back button */}
      <button
        onClick={handleGoHome}
        className="absolute top-8 left-8 flex items-center space-x-2 text-gray-600 hover:text-gray-800 transition-colors"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        <span>ホームに戻る</span>
      </button>

      {/* Main content */}
      <div className="flex flex-col items-center space-y-8 max-w-2xl w-full">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            AI受付システム
          </h1>
          <p className="text-lg text-gray-600">
            音声でご用件をお聞かせください
          </p>
        </div>

        {/* Voice Indicator */}
        <VoiceIndicator
          active={status !== 'idle'}
          isListening={isListening}
          isSpeaking={isSpeaking}
          level={voiceLevel}
          className="mb-8"
        />

        {/* Status Display */}
        <StatusDisplay
          status={status}
          message={message}
          visitorName={conversationState.visitorName}
          error={error}
          showProgress={status === 'connecting' || status === 'processing'}
          className="w-full"
        />

        {/* Action buttons */}
        {status === 'error' && (
          <div className="flex space-x-4">
            <button
              onClick={handleRetry}
              className="px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-300"
            >
              再試行
            </button>
            <button
              onClick={handleGoHome}
              className="px-6 py-3 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-300"
            >
              ホームに戻る
            </button>
          </div>
        )}

        {status === 'complete' && (
          <div className="text-center">
            <p className="text-sm text-gray-500 mb-4">
              5秒後に自動でホーム画面に戻ります
            </p>
            <button
              onClick={handleGoHome}
              className="px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-300"
            >
              今すぐホームに戻る
            </button>
          </div>
        )}
      </div>

      {/* Debug info (development only) */}
      {process.env.NODE_ENV === 'development' && (
        <div className="absolute bottom-4 right-4 text-xs text-gray-400 bg-white p-2 rounded shadow">
          <div>Status: {status}</div>
          <div>Voice Level: {Math.round(voiceLevel)}%</div>
          <div>Listening: {isListening ? 'Yes' : 'No'}</div>
          <div>Speaking: {isSpeaking ? 'Yes' : 'No'}</div>
        </div>
      )}
    </div>
  );
}