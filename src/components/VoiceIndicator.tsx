interface VoiceIndicatorProps {
  active: boolean;
  isListening?: boolean;
  isSpeaking?: boolean;
  level?: number; // 0-100 for voice level indication
  className?: string;
}

/**
 * Visual indicator for voice recognition and audio activity
 * Provides real-time feedback on audio input/output state
 */
export default function VoiceIndicator({ 
  active, 
  isListening = false,
  isSpeaking = false,
  level = 0,
  className = '' 
}: VoiceIndicatorProps) {
  
  if (!active) {
    return null;
  }

  return (
    <div className={`flex flex-col items-center space-y-4 ${className}`}>
      {/* Main voice indicator circle */}
      <div className="relative">
        {/* Outer pulse ring */}
        <div 
          className={`
            absolute inset-0 rounded-full
            ${isListening ? 'animate-ping bg-blue-400 opacity-75' : ''}
            ${isSpeaking ? 'animate-pulse bg-green-400 opacity-75' : ''}
          `}
          style={{
            transform: `scale(${1 + level / 200})`, // Scale based on voice level
          }}
        />
        
        {/* Main indicator circle */}
        <div 
          className={`
            relative w-24 h-24 rounded-full flex items-center justify-center
            transition-all duration-200 ease-in-out
            ${isListening ? 'bg-blue-500 shadow-lg shadow-blue-500/50' : ''}
            ${isSpeaking ? 'bg-green-500 shadow-lg shadow-green-500/50' : ''}
            ${!isListening && !isSpeaking ? 'bg-gray-400' : ''}
          `}
        >
          {/* Microphone icon for listening */}
          {isListening && (
            <svg
              className="w-8 h-8 text-white animate-pulse"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z"
                clipRule="evenodd"
              />
            </svg>
          )}
          
          {/* Speaker icon for speaking */}
          {isSpeaking && (
            <svg
              className="w-8 h-8 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
              />
            </svg>
          )}
          
          {/* Idle state icon */}
          {!isListening && !isSpeaking && (
            <svg
              className="w-8 h-8 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
              />
            </svg>
          )}
        </div>
      </div>
      
      {/* Voice level bars */}
      {(isListening || isSpeaking) && (
        <div className="flex space-x-1 items-end">
          {Array.from({ length: 5 }, (_, i) => (
            <div
              key={i}
              className={`
                w-2 rounded-t transition-all duration-100
                ${level > (i * 20) 
                  ? isListening 
                    ? 'bg-blue-500' 
                    : 'bg-green-500'
                  : 'bg-gray-300'
                }
              `}
              style={{
                height: `${Math.max(8, (level / 100) * 32)}px`,
                animationDelay: `${i * 100}ms`,
              }}
            />
          ))}
        </div>
      )}
      
      {/* Status text */}
      <div className="text-center">
        <p className={`
          text-sm font-medium
          ${isListening ? 'text-blue-600' : ''}
          ${isSpeaking ? 'text-green-600' : ''}
          ${!isListening && !isSpeaking ? 'text-gray-500' : ''}
        `}>
          {isListening && '音声を認識中...'}
          {isSpeaking && 'AI応答中...'}
          {!isListening && !isSpeaking && '待機中'}
        </p>
        
        {/* Voice level percentage */}
        {(isListening || isSpeaking) && level > 0 && (
          <p className="text-xs text-gray-400 mt-1">
            音声レベル: {Math.round(level)}%
          </p>
        )}
      </div>
    </div>
  );
}