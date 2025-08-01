'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import ReceptionButton from '@/components/ReceptionButton';

export default function Home() {
  const router = useRouter();
  const [isStarting, setIsStarting] = useState(false);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const handleStartReception = () => {
    console.log('Button clicked, starting reception...');
    setIsStarting(true);
    
    // Small delay for visual feedback
    setTimeout(() => {
      console.log('Navigating to reception page...', router);
      router.push('/reception');
    }, 500);
  };

  // Prevent hydration issues by only rendering interactive content on client
  if (!isClient) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-8 bg-gradient-to-br from-blue-50 to-white">
        <div className="text-center">
          <h1 className="text-5xl font-bold text-gray-900 mb-4">AI受付システム</h1>
          <p className="text-xl text-gray-600">読み込み中...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 bg-gradient-to-br from-blue-50 to-white">
      {/* Header */}
      <div className="text-center mb-12">
        <h1 className="text-5xl font-bold text-gray-900 mb-4">
          AI受付システム
        </h1>
        <p className="text-xl text-gray-600 mb-2">
          音声対話による自動受付サービス
        </p>
        <p className="text-lg text-gray-500">
          ボタンを押してご用件をお聞かせください
        </p>
      </div>

      {/* Reception Button */}
      <div className="mb-12">
        <button
          onClick={handleStartReception}
          disabled={isStarting}
          className={`
            relative w-64 h-64 rounded-full text-white text-2xl font-bold 
            transition-all duration-200 ease-in-out focus:outline-none focus:ring-4 
            focus:ring-blue-300 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed 
            shadow-lg hover:shadow-xl
            ${isStarting 
              ? 'bg-green-500 hover:bg-green-600 animate-pulse' 
              : 'bg-blue-500 hover:bg-blue-600'
            }
          `}
        >
          <div className="flex flex-col items-center justify-center h-full">
            {isStarting ? (
              <>
                <div className="mb-2">🎤</div>
                <span>受付中</span>
              </>
            ) : (
              <>
                <div className="mb-2">▶️</div>
                <span>受付開始</span>
              </>
            )}
          </div>
        </button>
        <p className="mt-4 text-lg text-gray-600 text-center">
          {isStarting 
            ? 'ご用件をお聞かせください' 
            : 'ボタンを押して受付を開始してください'
          }
        </p>
      </div>

      {/* Instructions */}
      <div className="max-w-2xl text-center space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Step 1 */}
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <div className="text-3xl mb-3">1️⃣</div>
            <h3 className="font-semibold text-gray-900 mb-2">受付開始</h3>
            <p className="text-sm text-gray-600">
              上のボタンを押して音声受付を開始してください
            </p>
          </div>

          {/* Step 2 */}
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <div className="text-3xl mb-3">2️⃣</div>
            <h3 className="font-semibold text-gray-900 mb-2">ご用件を話す</h3>
            <p className="text-sm text-gray-600">
              お名前とご用件を音声でお聞かせください
            </p>
          </div>

          {/* Step 3 */}
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <div className="text-3xl mb-3">3️⃣</div>
            <h3 className="font-semibold text-gray-900 mb-2">AI案内</h3>
            <p className="text-sm text-gray-600">
              AIが適切な案内をいたします
            </p>
          </div>
        </div>

        {/* Notice */}
        <div className="bg-blue-50 p-6 rounded-lg border border-blue-200">
          <h4 className="font-semibold text-blue-900 mb-2">ご利用について</h4>
          <ul className="text-sm text-blue-800 space-y-1 text-left">
            <li>• 会議のご予約は事前予約制です</li>
            <li>• 配送業者の方は奥の呼び鈴をご利用ください</li>
            <li>• 新規営業のお取引はお断りしております</li>
            <li>• マイクの使用許可が必要です</li>
          </ul>
        </div>
      </div>

      {/* Footer */}
      <footer className="mt-16 text-center text-sm text-gray-400">
        <p>AI Reception System v1.0</p>
        <p className="mt-1">音声認識技術により自動応対いたします</p>
      </footer>
    </main>
  );
}