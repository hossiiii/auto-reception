/**
 * WebRTC Connection Utilities for OpenAI Realtime API
 * Handles audio streaming, connection management, and reconnection logic
 */

import { receptionLogger } from './logger';

export interface WebRTCConfig {
  apiKey: string;
  sessionId?: string;
  onConnectionStateChange?: (state: RTCPeerConnectionState) => void;
  onAudioReceived?: (audioData: ArrayBuffer) => void;
  onTranscriptReceived?: (transcript: string) => void;
  onError?: (error: Error) => void;
  onReconnectNeeded?: () => void;
}

export interface SessionInfo {
  session_id: string;
  client_secret: string;
  expires_at: number;
  model: string;
  voice: string;
}

export class OpenAIRealtimeConnection {
  private peerConnection: RTCPeerConnection | null = null;
  private dataChannel: RTCDataChannel | null = null;
  private localStream: MediaStream | null = null;
  private remoteAudioElement: HTMLAudioElement | null = null;
  private config: WebRTCConfig;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3;
  private connectionTimeout: NodeJS.Timeout | null = null;
  private isInitialized = false;

  constructor(config: WebRTCConfig) {
    this.config = config;
    this.setupAudioElement();
  }

  /**
   * Initialize WebRTC connection to OpenAI Realtime API
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log('Connection already initialized, skipping...');
      return;
    }
    
    this.isInitialized = true;
    receptionLogger.logWebRTC('WebRTC接続の初期化を開始');
    
    try {
      // Create peer connection with STUN server
      this.peerConnection = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' }
        ],
        iceCandidatePoolSize: 10,
      });
      receptionLogger.logWebRTC('PeerConnectionを作成しました');

      // Set up connection state monitoring
      this.peerConnection.onconnectionstatechange = () => {
        const state = this.peerConnection?.connectionState;
        receptionLogger.logWebRTC(`WebRTC接続状態変更: ${state}`);
        
        if (this.config.onConnectionStateChange) {
          this.config.onConnectionStateChange(state || 'closed');
        }

        if (state === 'failed' || state === 'disconnected') {
          receptionLogger.logError(`接続に問題が発生: ${state} - 再接続を試行します`);
          this.handleConnectionFailure();
        }
      };

      // Handle ICE connection state changes
      this.peerConnection.oniceconnectionstatechange = () => {
        const state = this.peerConnection?.iceConnectionState;
        receptionLogger.logWebRTC(`ICE接続状態変更: ${state}`);
        
        if (state === 'failed' || state === 'disconnected') {
          receptionLogger.logError(`ICE接続に問題が発生: ${state}`);
          this.handleConnectionFailure();
        }
      };

      // Set up data channel for control messages
      this.dataChannel = this.peerConnection.createDataChannel('control', {
        ordered: true,
      });

      this.dataChannel.onopen = () => {
        receptionLogger.logWebRTC('データチャネルが開きました - 初期設定を送信します');
        this.sendInitialConfiguration();
      };

      this.dataChannel.onmessage = (event) => {
        this.handleDataChannelMessage(event.data);
      };

      // Handle incoming audio streams
      this.peerConnection.ontrack = (event) => {
        receptionLogger.logWebRTC(`リモートトラック受信: ${event.track.kind}`);
        if (event.track.kind === 'audio' && this.remoteAudioElement) {
          this.remoteAudioElement.srcObject = event.streams[0];
          this.remoteAudioElement.play().catch((error) => {
            receptionLogger.logError(`音声再生エラー: ${error.message}`);
          });
        }
      };

      // Get user microphone
      await this.setupLocalAudio();

      // Create and send offer
      await this.createOffer();

      // Set connection timeout
      this.connectionTimeout = setTimeout(() => {
        if (this.peerConnection?.connectionState !== 'connected') {
          this.handleConnectionFailure();
        }
      }, 10000);

    } catch (error) {
      console.error('WebRTC initialization failed:', error);
      if (this.config.onError) {
        this.config.onError(error as Error);
      }
      throw error;
    }
  }

  /**
   * Set up local audio capture
   */
  private async setupLocalAudio(): Promise<void> {
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000, // PCM16 format for OpenAI
        },
        video: false,
      });

      // Add audio tracks to peer connection
      this.localStream.getTracks().forEach(track => {
        if (this.peerConnection) {
          this.peerConnection.addTrack(track, this.localStream!);
        }
      });

    } catch (error) {
      console.error('Failed to access microphone:', error);
      throw new Error('マイクへのアクセスが必要です。ブラウザの設定でマイクを許可してください。');
    }
  }

  /**
   * Set up audio element for playing received audio
   */
  private setupAudioElement(): void {
    this.remoteAudioElement = document.createElement('audio');
    this.remoteAudioElement.autoplay = true;
    this.remoteAudioElement.style.display = 'none';
    document.body.appendChild(this.remoteAudioElement);
  }

  /**
   * Create WebRTC offer
   */
  private async createOffer(): Promise<void> {
    if (!this.peerConnection) return;

    try {
      const offer = await this.peerConnection.createOffer({
        offerToReceiveAudio: true,
      });

      await this.peerConnection.setLocalDescription(offer);

      // Send offer to OpenAI Realtime API using correct endpoint
      const response = await fetch('https://api.openai.com/v1/realtime?model=gpt-4o-mini-realtime-preview-2024-12-17', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/sdp',
        },
        body: offer.sdp,
      });

      if (!response.ok) {
        throw new Error(`Failed to send offer: ${response.status}`);
      }

      const answerSdp = await response.text();
      
      await this.peerConnection.setRemoteDescription({
        type: 'answer',
        sdp: answerSdp,
      });

    } catch (error) {
      console.error('Failed to create/send offer:', error);
      throw error;
    }
  }

  /**
   * Send initial configuration to OpenAI
   */
  private sendInitialConfiguration(): void {
    if (!this.dataChannel) return;

    const config = {
      type: 'session.update',
      session: {
        instructions: `あなたは企業の受付AIアシスタントです。来訪者への対応を行います。

基本的な対応フロー:
1. まず「いらっしゃいませ。ご用件をお聞かせください」と挨拶
2. 来訪者の用件を確認し、以下に分類:
   - 会議・打ち合わせ: 名前を確認してcheck_reservationツールでカレンダーをチェック
   - 配送業者: 奥の呼び鈴を案内  
   - 営業訪問: 丁寧にお断り
   - その他: スタッフを呼び出し

対応時の注意点:
- 常に丁寧で親切な日本語で応答
- 簡潔で分かりやすい説明を心がける
- 会議や打ち合わせの用件で来訪者が名前を名乗った場合は、必ずcheck_reservationツールを使用して予約を確認する
- 名前を聞き取れない場合は「お名前をお聞かせください」と尋ねる
- エラー時は「システムエラーが発生しました。スタッフをお呼びします」
- 予約が見つからない場合は事前予約制である旨を伝える

IMPORTANT: 来訪者が「田中と申します」「山田です」など名前を名乗り、会議や打ち合わせの用件の場合は、必ずcheck_reservationツールを呼び出してください。`,
        voice: 'alloy',
        input_audio_format: 'pcm16',
        output_audio_format: 'pcm16',
        input_audio_transcription: {
          model: 'whisper-1'
        },
        turn_detection: {
          type: 'server_vad',
          threshold: 0.5,
          prefix_padding_ms: 300,
          silence_duration_ms: 200,
        },
        tools: [
          {
            type: 'function',
            name: 'check_reservation',
            description: '来訪者の名前または会社名で本日の会議室予約を確認します。会議や打ち合わせの用件で来訪者が名前を名乗った場合は必ず使用してください。',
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
        ],
      },
    };

    receptionLogger.logWebRTC('OpenAI Realtime API設定送信', {
      hasTools: true,
      toolsCount: 1
    });

    this.dataChannel.send(JSON.stringify(config));
  }

  /**
   * Handle messages received through data channel
   */
  private handleDataChannelMessage(data: string): void {
    try {
      const message = JSON.parse(data);
      
      // 全てのメッセージタイプをログ出力
      receptionLogger.logWebRTC(`メッセージ受信: ${message.type}`, {
        messageType: message.type,
        hasItem: !!message.item,
        itemType: message.item?.type,
        hasFunctionCall: !!message.function_call || !!message.item?.function_call,
        fullMessage: message
      });
      
      switch (message.type) {
        case 'conversation.item.input_audio_transcription.completed':
          receptionLogger.logConversation(`音声入力: "${message.transcript}"`);
          if (this.config.onTranscriptReceived) {
            this.config.onTranscriptReceived(message.transcript);
          }
          break;
          
        case 'conversation.item.created':
          // 入力された音声の内容を確認
          if (message.item?.content?.[0]?.transcript) {
            receptionLogger.logConversation(`音声認識結果: "${message.item.content[0].transcript}"`);
          }
          break;
          
        case 'response.created':
          receptionLogger.logAIDecision('AI応答生成開始');
          break;
          
        case 'response.function_call_arguments.done':
          receptionLogger.logAIDecision('ツール呼び出し準備完了');
          receptionLogger.logWebRTC('ツール呼び出し引数完了メッセージ', {
            messageType: message.type,
            hasName: !!message.name,
            hasCallId: !!message.call_id,
            hasArguments: !!message.arguments,
            fullMessage: JSON.stringify(message, null, 2)
          });
          // このメッセージから直接ツール呼び出しを実行する
          if (message.name && message.call_id) {
            this.handleFunctionCallArgsDone(message);
          }
          break;
          
        case 'response.output_item.added':
          if (message.item?.type === 'function_call') {
            receptionLogger.logAIDecision('ファンクションコール検出');
            receptionLogger.logWebRTC('ファンクションコールメッセージ', {
              messageType: message.type,
              item: message.item
            });
            this.handleToolCall(message.item);
          } else {
            receptionLogger.logWebRTC('output_item.added (非ファンクションコール)', {
              itemType: message.item?.type
            });
          }
          break;
          
        case 'response.done':
          receptionLogger.logAIDecision('AI応答完了');
          break;
          
        case 'error':
          receptionLogger.logError(`OpenAIエラー: ${message.error?.message || 'Unknown error'}`);
          if (this.config.onError) {
            this.config.onError(new Error(message.error.message || 'OpenAI API error'));
          }
          break;
      }
    } catch (error) {
      receptionLogger.logError(`音声メッセージ処理エラー: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Handle function call arguments done message
   */
  private async handleFunctionCallArgsDone(message: any): Promise<void> {
    if (!this.dataChannel) return;

    try {
      const functionName = message.name;
      const callId = message.call_id;
      const arguments_ = JSON.parse(message.arguments || '{}');
      
      receptionLogger.logAIDecision('🛠️ function_call_arguments.done処理', {
        functionName,
        callId,
        arguments: arguments_
      });

      if (functionName === 'check_reservation') {
        const visitorName = arguments_.visitor_name as string;
        
        if (!visitorName) {
          receptionLogger.logError('visitor_nameが見つかりません', {
            arguments: arguments_,
            rawArguments: message.arguments
          });
          return;
        }
        
        receptionLogger.logConversation('📅 カレンダー確認ツール実行', {
          visitorName
        });

        // Call the supervisor API endpoint
        const response = await fetch('/api/responses', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            visitor_input: `${visitorName}と申します。会議の予約をしています。`,
          }),
        });

        const result = await response.json();
        
        receptionLogger.logAIDecision('📋 カレンダー確認結果', {
          success: result.success,
          reservationFound: result.reservation_found,
          message: result.response_message
        });

        // Send tool response back to OpenAI
        const toolResponse = {
          type: 'conversation.item.create',
          item: {
            type: 'function_call_output',
            call_id: callId,
            output: JSON.stringify({
              success: result.success,
              reservation_found: result.reservation_found,
              message: result.response_message,
              action_required: result.action_required
            })
          }
        };

        this.dataChannel.send(JSON.stringify(toolResponse));

      } else {
        receptionLogger.logError(`未知のツール呼び出し: ${functionName}`);
      }

    } catch (error) {
      receptionLogger.logError('function_call_arguments.done処理エラー', {
        error: error instanceof Error ? error.message : String(error),
        messageStructure: message
      });
    }
  }

  /**
   * Handle tool calls from OpenAI Realtime API
   */
  private async handleToolCall(message: any): Promise<void> {
    if (!this.dataChannel) return;

    try {
      // Try different message structures
      let toolCall = null;
      let functionName: string | null = null;
      let arguments_: any = {};
      let callId: string | null = null;

      // Structure 1: Direct function_call
      if (message.function_call) {
        toolCall = message.function_call;
        functionName = toolCall.name;
        arguments_ = JSON.parse(toolCall.arguments || '{}');
        callId = message.call_id;
      }
      // Structure 2: Item with function_call
      else if (message.type === 'function_call') {
        functionName = message.name;
        arguments_ = JSON.parse(message.arguments || '{}');
        callId = message.call_id;
      }
      // Structure 3: Nested in item  
      else if (message.type === 'function_call' || message.item?.type === 'function_call') {
        const funcCall = message.type === 'function_call' ? message : message.item;
        functionName = funcCall.name;
        arguments_ = JSON.parse(funcCall.arguments || '{}');
        callId = funcCall.call_id;
      }
      
      receptionLogger.logAIDecision('🛠️ ツール呼び出し実行', {
        functionName,
        arguments: arguments_,
        callId,
        messageStructure: message
      });

      if (functionName === 'check_reservation') {
        const visitorName = arguments_.visitor_name as string;
        
        receptionLogger.logConversation('📅 カレンダー確認ツール実行', {
          visitorName
        });

        // Call the supervisor API endpoint
        const response = await fetch('/api/responses', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            visitor_input: `${visitorName}と申します。会議の予約をしています。`,
          }),
        });

        const result = await response.json();
        
        receptionLogger.logAIDecision('📋 カレンダー確認結果', {
          success: result.success,
          reservationFound: result.reservation_found,
          message: result.response_message
        });

        // Send tool response back to OpenAI
        const toolResponse = {
          type: 'conversation.item.create',
          item: {
            type: 'function_call_output',
            call_id: callId,
            output: JSON.stringify({
              success: result.success,
              reservation_found: result.reservation_found,
              message: result.response_message,
              action_required: result.action_required
            })
          }
        };

        this.dataChannel.send(JSON.stringify(toolResponse));

      } else {
        receptionLogger.logError(`未知のツール呼び出し: ${functionName}`, {
          messageStructure: message
        });
      }

    } catch (error) {
      receptionLogger.logError('ツール呼び出し処理エラー', {
        error: error instanceof Error ? error.message : String(error),
        messageStructure: message
      });
    }
  }

  /**
   * Handle connection failures and attempt reconnection
   */
  private async handleConnectionFailure(): Promise<void> {
    console.log('Connection failed, attempting reconnection...');
    
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached');
      if (this.config.onError) {
        this.config.onError(new Error('接続が失敗しました。ページを再読み込みしてください。'));
      }
      return;
    }

    this.reconnectAttempts++;
    
    try {
      await this.disconnect();
      
      // Wait before reconnecting
      await new Promise(resolve => setTimeout(resolve, 1000 * this.reconnectAttempts));
      
      if (this.config.onReconnectNeeded) {
        this.config.onReconnectNeeded();
      }
      
    } catch (error) {
      console.error('Reconnection failed:', error);
    }
  }

  /**
   * Send audio data through the connection
   */
  sendAudioData(audioData: ArrayBuffer): void {
    if (this.dataChannel?.readyState === 'open') {
      receptionLogger.logWebRTC(`音声データ送信: ${audioData.byteLength} bytes`);
      const message = {
        type: 'conversation.item.create',
        item: {
          type: 'message',
          role: 'user',
          content: [{
            type: 'input_audio',
            audio: arrayBufferToBase64(audioData),
          }],
        },
      };
      
      this.dataChannel.send(JSON.stringify(message));
    } else {
      receptionLogger.logError(`データチャネルが利用できません (状態: ${this.dataChannel?.readyState || 'null'})`);
    }
  }

  /**
   * Mute/unmute microphone
   */
  setMicrophoneEnabled(enabled: boolean): void {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach(track => {
        track.enabled = enabled;
      });
    }
  }

  /**
   * Get current connection state
   */
  getConnectionState(): RTCPeerConnectionState {
    return this.peerConnection?.connectionState || 'closed';
  }

  /**
   * Disconnect and cleanup
   */
  async disconnect(): Promise<void> {
    receptionLogger.logWebRTC('WebRTC接続を切断しています...');

    if (this.connectionTimeout) {
      clearTimeout(this.connectionTimeout);
      this.connectionTimeout = null;
    }

    if (this.dataChannel) {
      this.dataChannel.close();
      this.dataChannel = null;
    }

    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
      receptionLogger.logWebRTC('ローカル音声ストリームを停止しました');
    }

    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }

    if (this.remoteAudioElement) {
      this.remoteAudioElement.remove();
      this.remoteAudioElement = null;
    }

    this.reconnectAttempts = 0;
    this.isInitialized = false;
    receptionLogger.logWebRTC('WebRTC接続の切断が完了しました');
  }
}

/**
 * Utility function to convert ArrayBuffer to base64
 */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Create a new WebRTC connection with OpenAI API key
 */
export async function createRealtimeConnection(
  apiKey: string,
  callbacks: Omit<WebRTCConfig, 'apiKey'>
): Promise<OpenAIRealtimeConnection> {
  
  const connection = new OpenAIRealtimeConnection({
    apiKey: apiKey,
    ...callbacks
  });

  await connection.initialize();
  return connection;
}

/**
 * Check if WebRTC is supported in the current browser
 */
export function isWebRTCSupported(): boolean {
  return !!(
    window.RTCPeerConnection &&
    navigator.mediaDevices &&
    navigator.mediaDevices.getUserMedia
  );
}