import { ReactNode } from 'react';

export type StatusType = 'idle' | 'connecting' | 'listening' | 'processing' | 'responding' | 'complete' | 'error';

interface StatusDisplayProps {
  status: StatusType;
  message?: string;
  visitorName?: string;
  error?: string;
  className?: string;
  showProgress?: boolean;
}

/**
 * Status display component showing current processing state
 * Provides clear feedback on the reception system's current state
 */
export default function StatusDisplay({ 
  status, 
  message,
  visitorName,
  error,
  className = '',
  showProgress = false
}: StatusDisplayProps) {
  
  const getStatusConfig = (status: StatusType) => {
    const configs = {
      idle: {
        color: 'gray',
        icon: '⏸️',
        title: 'スタンバイ',
        description: '受付を開始するにはボタンを押してください'
      },
      connecting: {
        color: 'blue',
        icon: '🔄',
        title: '接続中',
        description: 'AIシステムに接続しています...'
      },
      listening: {
        color: 'blue',
        icon: '🎤',
        title: '音声認識中',
        description: 'ご用件をお聞かせください'
      },
      processing: {
        color: 'yellow',
        icon: '⚙️',
        title: '処理中',
        description: '予約情報を確認しています...'
      },
      responding: {
        color: 'green',
        icon: '🔊',
        title: 'AI応答中',
        description: 'しばらくお待ちください'
      },
      complete: {
        color: 'green',
        icon: '✅',
        title: '処理完了',
        description: 'ご案内いたしました'
      },
      error: {
        color: 'red',
        icon: '❌',
        title: 'エラー',
        description: 'システムエラーが発生しました'
      },
    };
    
    return configs[status];
  };

  const config = getStatusConfig(status);
  const colorClasses = {
    gray: 'bg-gray-50 border-gray-200 text-gray-700',
    blue: 'bg-blue-50 border-blue-200 text-blue-700',
    yellow: 'bg-yellow-50 border-yellow-200 text-yellow-700',
    green: 'bg-green-50 border-green-200 text-green-700',
    red: 'bg-red-50 border-red-200 text-red-700',
  };

  return (
    <div className={`w-full max-w-md mx-auto ${className}`}>
      {/* Main status card */}
      <div className={`
        p-6 rounded-lg border-2 transition-all duration-300
        ${colorClasses[config.color as keyof typeof colorClasses]}
      `}>
        {/* Status header */}
        <div className="flex items-center justify-center mb-4">
          <span className="text-3xl mr-3" role="img" aria-label={config.title}>
            {config.icon}
          </span>
          <h3 className="text-xl font-bold">
            {config.title}
          </h3>
        </div>
        
        {/* Progress indicator */}
        {showProgress && (status === 'connecting' || status === 'processing') && (
          <div className="mb-4">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className={`
                  h-2 rounded-full transition-all duration-500
                  ${config.color === 'blue' ? 'bg-blue-500' : 'bg-yellow-500'}
                  ${status === 'connecting' ? 'animate-pulse' : ''}
                `}
                style={{
                  width: status === 'connecting' ? '60%' : '80%',
                  animation: status === 'processing' ? 'progress 2s ease-in-out infinite' : undefined
                }}
              />
            </div>
          </div>
        )}
        
        {/* Status description */}
        <p className="text-center mb-2">
          {message || config.description}
        </p>
        
        {/* Visitor information */}
        {visitorName && (
          <div className="mt-4 p-3 bg-white rounded border">
            <p className="text-sm text-gray-600">
              来訪者: <span className="font-medium">{visitorName}</span>
            </p>
          </div>
        )}
        
        {/* Error details */}
        {error && status === 'error' && (
          <div className="mt-4 p-3 bg-red-100 rounded border border-red-200">
            <p className="text-sm text-red-600">
              {error}
            </p>
          </div>
        )}
        
        {/* Loading animation for active states */}
        {(status === 'connecting' || status === 'processing' || status === 'listening') && (
          <div className="flex justify-center mt-4">
            <div className="flex space-x-1">
              {Array.from({ length: 3 }, (_, i) => (
                <div
                  key={i}
                  className={`
                    w-2 h-2 rounded-full animate-bounce
                    ${config.color === 'blue' ? 'bg-blue-500' : 
                      config.color === 'yellow' ? 'bg-yellow-500' : 'bg-gray-500'}
                  `}
                  style={{
                    animationDelay: `${i * 0.1}s`,
                    animationDuration: '0.6s'
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
      
      {/* Additional status information */}
      {status !== 'idle' && status !== 'error' && (
        <div className="mt-4 text-center">
          <p className="text-sm text-gray-500">
            AI受付システム稼働中
          </p>
        </div>
      )}
    </div>
  );
}

/* CSS animation for progress bar */
const progressKeyframes = `
  @keyframes progress {
    0% { width: 10%; }
    50% { width: 90%; }
    100% { width: 80%; }
  }
`;

// Inject CSS if not already present
if (typeof document !== 'undefined' && !document.querySelector('#status-progress-styles')) {
  const style = document.createElement('style');
  style.id = 'status-progress-styles';
  style.textContent = progressKeyframes;
  document.head.appendChild(style);
}