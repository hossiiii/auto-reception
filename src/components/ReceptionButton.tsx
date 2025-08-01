import { useState } from 'react';

interface ReceptionButtonProps {
  onClick: () => void;
  disabled?: boolean;
  isActive?: boolean;
  className?: string;
}

/**
 * Large reception start button component
 * Provides clear visual feedback and accessibility features
 */
export default function ReceptionButton({ 
  onClick, 
  disabled = false, 
  isActive = false,
  className = '' 
}: ReceptionButtonProps) {
  const [isPressed, setIsPressed] = useState(false);

  const baseClasses = `
    relative
    w-64 h-64
    rounded-full
    text-white
    text-2xl
    font-bold
    transition-all
    duration-200
    ease-in-out
    focus:outline-none
    focus:ring-4
    focus:ring-blue-300
    active:scale-95
    disabled:opacity-50
    disabled:cursor-not-allowed
    shadow-lg
    hover:shadow-xl
  `;

  const activeClasses = isActive
    ? 'bg-green-500 hover:bg-green-600 animate-pulse'
    : 'bg-blue-500 hover:bg-blue-600';

  const disabledClasses = disabled
    ? 'bg-gray-400 cursor-not-allowed'
    : '';

  return (
    <div className="flex flex-col items-center">
      <button
        onClick={onClick}
        disabled={disabled}
        className={`${baseClasses} ${activeClasses} ${disabledClasses} ${className}`}
        onMouseDown={() => setIsPressed(true)}
        onMouseUp={() => setIsPressed(false)}
        onMouseLeave={() => setIsPressed(false)}
        aria-label={isActive ? '受付中' : '受付開始'}
      >
        <div className="flex flex-col items-center justify-center h-full">
          {isActive ? (
            <>
              <div className="mb-2">
                <svg
                  className="w-12 h-12 animate-pulse"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <span>受付中</span>
            </>
          ) : (
            <>
              <div className="mb-2">
                <svg
                  className="w-12 h-12"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
                  />
                </svg>
              </div>
              <span>受付開始</span>
            </>
          )}
        </div>
        
        {/* Ripple effect */}
        {isPressed && (
          <div className="absolute inset-0 rounded-full bg-white opacity-20 animate-ping" />
        )}
      </button>
      
      {/* Status text below button */}
      <p className="mt-4 text-lg text-gray-600 text-center">
        {isActive 
          ? 'ご用件をお聞かせください' 
          : 'ボタンを押して受付を開始してください'
        }
      </p>
    </div>
  );
}