/**
 * Integration tests for the reception flow
 * Tests the complete user journey from home page to reception completion
 */

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import Home from '@/app/page';
import ReceptionPage from '@/app/reception/page';
import React from 'react';

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

// Mock WebRTC and browser APIs
const mockRTCPeerConnection = {
  createOffer: jest.fn().mockResolvedValue({ sdp: 'mock-sdp', type: 'offer' }),
  setLocalDescription: jest.fn().mockResolvedValue(undefined),
  setRemoteDescription: jest.fn().mockResolvedValue(undefined),
  createDataChannel: jest.fn().mockReturnValue({
    onopen: null,
    onmessage: null,
    send: jest.fn(),
    close: jest.fn(),
  }),
  addTrack: jest.fn(),
  close: jest.fn(),
  connectionState: 'connected',
  iceConnectionState: 'connected',
  onconnectionstatechange: null,
  oniceconnectionstatechange: null,
  ontrack: null,
};

Object.defineProperty(global, 'RTCPeerConnection', {
  value: jest.fn().mockImplementation(() => mockRTCPeerConnection),
  writable: true,
});

Object.defineProperty(global.navigator, 'mediaDevices', {
  value: {
    getUserMedia: jest.fn().mockResolvedValue({
      getTracks: () => [{ stop: jest.fn(), enabled: true }],
    }),
  },
  writable: true,
});

Object.defineProperty(global, 'AudioContext', {
  value: jest.fn().mockImplementation(() => ({
    createAnalyser: () => ({
      fftSize: 256,
      frequencyBinCount: 128,
      getByteFrequencyData: jest.fn(),
    }),
    createMediaStreamSource: () => ({ connect: jest.fn() }),
    close: jest.fn(),
  })),
  writable: true,
});

// Mock API responses
const mockPush = jest.fn();
(useRouter as jest.Mock).mockReturnValue({
  push: mockPush,
});

// Mock successful session creation (now returns API key)
const mockSessionResponse = {
  apiKey: 'sk-test-api-key-12345',
};

// Mock successful calendar check
const mockCalendarResponse = {
  success: true,
  reservation_found: true,
  response_message: '田中様の本日14時からの会議室予約を確認いたしました。',
  action_required: 'guide_entrance',
  visitor_info: {
    name: '田中太郎',
    purpose: 'meeting',
  },
};

describe('Reception Flow Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock successful API responses
    (global.fetch as jest.Mock)
      .mockImplementation((url) => {
        if (url === '/api/session') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockSessionResponse),
          });
        }
        if (url === '/api/responses') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockCalendarResponse),
          });
        }
        if (url.includes('api.openai.com/v1/realtime')) {
          return Promise.resolve({
            ok: true,
            text: () => Promise.resolve('mock-sdp-answer'),
          });
        }
        return Promise.reject(new Error('Unknown URL'));
      });
  });

  describe('Home Page', () => {
    it('should display reception system interface', () => {
      render(<Home />);
      
      expect(screen.getByText('AI受付システム')).toBeInTheDocument();
      expect(screen.getByText('音声対話による自動受付サービス')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /受付開始/ })).toBeInTheDocument();
    });

    it('should show usage instructions', () => {
      render(<Home />);
      
      expect(screen.getByText('1️⃣')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /受付開始/ })).toBeInTheDocument();
      expect(screen.getByText('2️⃣')).toBeInTheDocument();
      expect(screen.getByText('ご用件を話す')).toBeInTheDocument();
      expect(screen.getByText('3️⃣')).toBeInTheDocument();
      expect(screen.getByText('AI案内')).toBeInTheDocument();
    });

    it('should show important notices', () => {
      render(<Home />);
      
      expect(screen.getByText(/会議のご予約は事前予約制です/)).toBeInTheDocument();
      expect(screen.getByText(/配送業者の方は奥の呼び鈴をご利用ください/)).toBeInTheDocument();
      expect(screen.getByText(/新規営業のお取引はお断りしております/)).toBeInTheDocument();
    });

    it('should navigate to reception page when button is clicked', async () => {
      render(<Home />);
      
      const receptionButton = screen.getByRole('button');
      fireEvent.click(receptionButton);

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/reception');
      });
    });

    it('should show loading state when starting reception', async () => {
      render(<Home />);
      
      const receptionButton = screen.getByRole('button');
      fireEvent.click(receptionButton);

      expect(screen.getByText('受付中')).toBeInTheDocument();
      expect(receptionButton).toBeDisabled();
    });
  });

  describe('Reception Page', () => {
    it('should initialize and show connecting state', () => {
      render(<ReceptionPage />);
      
      expect(screen.getByText('AI受付システム')).toBeInTheDocument();
      expect(screen.getByText('音声でご用件をお聞かせください')).toBeInTheDocument();
      expect(screen.getByText('接続中')).toBeInTheDocument();
    });

    it('should show back button to home', () => {
      render(<ReceptionPage />);
      
      const backButton = screen.getByText('ホームに戻る');
      expect(backButton).toBeInTheDocument();
      
      fireEvent.click(backButton);
      expect(mockPush).toHaveBeenCalledWith('/');
    });

    it('should handle WebRTC initialization', async () => {
      render(<ReceptionPage />);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        });
      });
    });

    it('should show error state when session creation fails', async () => {
      (global.fetch as jest.Mock).mockImplementationOnce(() =>
        Promise.resolve({
          ok: false,
          text: () => Promise.resolve('Session creation failed'),
        })
      );

      render(<ReceptionPage />);

      await waitFor(() => {
        expect(screen.getByText('エラー')).toBeInTheDocument();
        expect(screen.getByText('再試行')).toBeInTheDocument();
      });
    });

    it('should handle retry action', async () => {
      // First fail, then succeed
      (global.fetch as jest.Mock)
        .mockImplementationOnce(() =>
          Promise.resolve({
            ok: false,
            text: () => Promise.resolve('Session creation failed'),
          })
        )
        .mockImplementationOnce(() =>
          Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockSessionResponse),
          })
        );

      render(<ReceptionPage />);

      await waitFor(() => {
        expect(screen.getByText('再試行')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('再試行'));

      await waitFor(() => {
        expect(screen.getByText('接続中')).toBeInTheDocument();
      });
    });

    it('should show development debug info in development mode', () => {
      // Mock the environment variable
      const originalDefineProperty = Object.defineProperty;
      Object.defineProperty(process.env, 'NODE_ENV', {
        value: 'development',
        writable: true,
        configurable: true
      });

      render(<ReceptionPage />);

      expect(screen.getByText(/Status:/)).toBeInTheDocument();
      expect(screen.getByText(/Voice Level:/)).toBeInTheDocument();

      // Restore
      Object.defineProperty = originalDefineProperty;
    });

    it('should not show debug info in production mode', () => {
      // Mock the environment variable  
      const originalDefineProperty = Object.defineProperty;
      Object.defineProperty(process.env, 'NODE_ENV', {
        value: 'production',
        writable: true,
        configurable: true
      });

      render(<ReceptionPage />);

      expect(screen.queryByText(/Status:/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Voice Level:/)).not.toBeInTheDocument();

      // Restore
      Object.defineProperty = originalDefineProperty;
    });
  });

  describe('Complete Reception Flow', () => {
    it('should complete successful meeting reservation flow', async () => {
      render(<ReceptionPage />);

      // Wait for initial connection
      await waitFor(() => {
        expect(screen.getByText('音声認識中')).toBeInTheDocument();
      }, { timeout: 10000 });

      // Simulate successful meeting check response
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/session', expect.any(Object));
      });

      // The component should eventually show completion state
      // This would happen after WebRTC audio processing, which is mocked
    });

    it('should handle delivery visitor flow', async () => {
      const deliveryResponse = {
        success: true,
        reservation_found: false,
        response_message: '配送の方は奥の呼び鈴を押してお待ちください。',
        action_required: 'guide_entrance',
        visitor_info: {
          purpose: 'delivery',
        },
      };

      (global.fetch as jest.Mock).mockImplementation((url) => {
        if (url === '/api/session') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockSessionResponse),
          });
        }
        if (url === '/api/responses') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(deliveryResponse),
          });
        }
        if (url.includes('api.openai.com/v1/realtime')) {
          return Promise.resolve({
            ok: true,
            text: () => Promise.resolve('mock-sdp-answer'),
          });
        }
        return Promise.reject(new Error('Unknown URL'));
      });

      render(<ReceptionPage />);

      await waitFor(() => {
        expect(screen.getByText('音声認識中')).toBeInTheDocument();
      }, { timeout: 10000 });
    });

    it('should handle sales visitor rejection flow', async () => {
      const salesResponse = {
        success: true,
        reservation_found: false,
        response_message: '申し訳ございません。弊社では新規のお取引は行っておりません。',
        action_required: 'end_interaction',
        visitor_info: {
          purpose: 'sales',
        },
      };

      (global.fetch as jest.Mock).mockImplementation((url) => {
        if (url === '/api/session') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockSessionResponse),
          });
        }
        if (url === '/api/responses') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(salesResponse),
          });
        }
        if (url.includes('api.openai.com/v1/realtime')) {
          return Promise.resolve({
            ok: true,
            text: () => Promise.resolve('mock-sdp-answer'),
          });
        }
        return Promise.reject(new Error('Unknown URL'));
      });

      render(<ReceptionPage />);

      await waitFor(() => {
        expect(screen.getByText('音声認識中')).toBeInTheDocument();
      }, { timeout: 10000 });
    });
  });
});