import '@testing-library/jest-dom'

// Extend Jest matchers with jest-dom
/// <reference types="@testing-library/jest-dom" />

// Mock environment variables for testing
process.env.GOOGLE_SERVICE_ACCOUNT_KEY = JSON.stringify({
  type: 'service_account',
  project_id: 'test-project',
  private_key_id: 'test-key-id',
  private_key: '-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC...\n-----END PRIVATE KEY-----\n',
  client_email: 'test@test-project.iam.gserviceaccount.com',
  client_id: '123456789',
  auth_uri: 'https://accounts.google.com/o/oauth2/auth',
  token_uri: 'https://oauth2.googleapis.com/token',
  auth_provider_x509_cert_url: 'https://www.googleapis.com/oauth2/v1/certs',
  client_x509_cert_url: 'https://www.googleapis.com/robot/v1/metadata/x509/test%40test-project.iam.gserviceaccount.com'
})

process.env.MEETING_ROOM_CALENDAR_IDS = 'room-a@test.com,room-b@test.com,room-c@test.com'
process.env.OPENAI_API_KEY = 'test-openai-key'
process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'

// Mock Google Calendar API
jest.mock('googleapis', () => ({
  google: {
    auth: {
      GoogleAuth: jest.fn().mockImplementation(() => ({
        getAccessToken: jest.fn().mockResolvedValue('mock-token'),
      })),
    },
    calendar: jest.fn().mockImplementation(() => ({
      events: {
        list: jest.fn(),
      },
      calendarList: {
        list: jest.fn().mockResolvedValue({
          data: {
            items: [{ id: 'test-calendar' }]
          }
        }),
      },
    })),
  },
}))

// Mock WebRTC APIs
global.RTCPeerConnection = jest.fn().mockImplementation(() => ({
  createOffer: jest.fn().mockResolvedValue({ sdp: 'mock-sdp', type: 'offer' }),
  createAnswer: jest.fn().mockResolvedValue({ sdp: 'mock-sdp', type: 'answer' }),
  setLocalDescription: jest.fn().mockResolvedValue(undefined),
  setRemoteDescription: jest.fn().mockResolvedValue(undefined),
  addTrack: jest.fn(),
  close: jest.fn(),
  connectionState: 'connected',
  iceConnectionState: 'connected',
  createDataChannel: jest.fn().mockReturnValue({
    send: jest.fn(),
    close: jest.fn(),
    readyState: 'open',
  }),
  onconnectionstatechange: null,
  oniceconnectionstatechange: null,
  ontrack: null,
}))

// Mock MediaDevices
Object.defineProperty(navigator, 'mediaDevices', {
  writable: true,
  value: {
    getUserMedia: jest.fn().mockResolvedValue({
      getTracks: () => [
        {
          kind: 'audio',
          enabled: true,
          stop: jest.fn(),
        }
      ],
    }),
  },
})

// Mock AudioContext
global.AudioContext = jest.fn().mockImplementation(() => ({
  createAnalyser: jest.fn().mockReturnValue({
    fftSize: 256,
    frequencyBinCount: 128,
    getByteFrequencyData: jest.fn(),
  }),
  createMediaStreamSource: jest.fn().mockReturnValue({
    connect: jest.fn(),
  }),
  close: jest.fn(),
}))

// Mock fetch for API calls
global.fetch = jest.fn()

// Suppress console errors during tests unless needed
global.console = {
  ...console,
  error: jest.fn(),
  warn: jest.fn(),
}