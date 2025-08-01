# AI Reception System

A Next.js-based AI reception web application with voice interaction and Google Calendar integration. This system provides automated reception services using OpenAI's Realtime API for natural voice conversations and Google Calendar API for meeting room reservation verification.

## 🎯 Features

- **Voice Interaction**: Real-time voice conversations using OpenAI Realtime API
- **Calendar Integration**: Automatic meeting room reservation verification via Google Calendar
- **Multiple Visitor Types**: Handles meetings, deliveries, sales visits, and general inquiries
- **Japanese Language Support**: Optimized for Japanese voice recognition and responses
- **WebRTC Audio**: Low-latency audio streaming for natural conversations
- **Responsive UI**: Clean, professional interface optimized for reception displays

## 🏗️ Architecture

### System Components

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Home Page     │────│ Reception Page  │────│  AI Processing  │
│   (Welcome)     │    │ (Voice Input)   │    │   (Calendar)    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         │              ┌────────────────┐               │
         └──────────────│  WebRTC Audio  │───────────────┘
                        │   Streaming    │
                        └────────────────┘
```

### Chat-Supervisor Pattern

- **Realtime Agent**: Provides immediate voice responses to maintain conversation flow
- **Supervisor Agent**: Handles complex processing like calendar checks and decision making

## 🚀 Quick Start

### Prerequisites

- Node.js 18.0 or later
- npm or yarn
- Google Cloud Project with Calendar API enabled
- OpenAI API key with Realtime API access

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd ai-reception-system
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env.local
   ```
   
   Edit `.env.local` with your actual credentials:
   ```env
   OPENAI_API_KEY=your-openai-api-key
   GOOGLE_SERVICE_ACCOUNT_KEY={"type":"service_account",...}
   MEETING_ROOM_CALENDAR_IDS=room-a@domain.com,room-b@domain.com
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```

4. **Run the development server**
   ```bash
   npm run dev
   ```

5. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## ⚙️ Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `OPENAI_API_KEY` | OpenAI API key with Realtime API access | ✅ |
| `GOOGLE_SERVICE_ACCOUNT_KEY` | Google service account credentials (JSON string) | ✅ |
| `MEETING_ROOM_CALENDAR_IDS` | Comma-separated list of meeting room calendar IDs | ✅ |
| `NEXT_PUBLIC_APP_URL` | Application URL for WebRTC connections | ✅ |
| `OPENAI_VOICE` | Voice model (alloy, echo, fable, onyx, nova, shimmer) | ❌ |
| `DEBUG` | Enable debug logging | ❌ |

### Google Calendar Setup

1. **Create a Google Cloud Project**
   - Go to [Google Cloud Console](https://console.cloud.google.com)
   - Create a new project or select existing one

2. **Enable Calendar API**
   - Navigate to "APIs & Services" → "Library"
   - Search for "Google Calendar API" and enable it

3. **Create Service Account**
   - Go to "IAM & Admin" → "Service Accounts"
   - Create a new service account
   - Download the JSON key file

4. **Share Calendars**
   - Share meeting room calendars with the service account email
   - Grant "See all event details" permission

### OpenAI API Setup

1. **Get API Access**
   - Sign up for OpenAI API access
   - Ensure Realtime API is enabled for your account

2. **Create API Key**
   - Generate an API key in the OpenAI Dashboard
   - Add it to your environment variables

## 🏃‍♂️ Usage

### Basic Flow

1. **Start Reception**: Click the "受付開始" button on the home page
2. **Voice Input**: Speak your name and purpose when prompted
3. **AI Processing**: The system processes your request and checks reservations
4. **Response**: Receive appropriate guidance based on your visitor type

### Visitor Types

- **Meeting Visitors**: Name verification → Calendar check → Entrance guidance
- **Delivery Personnel**: Direct guidance to service entrance
- **Sales Visitors**: Polite rejection with company policy
- **Other Inquiries**: Staff notification and assistance

## 🧪 Testing

### Run Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

### Test Types

- **Unit Tests**: Calendar tools, agent responses, utility functions
- **Integration Tests**: Complete reception flow, API endpoints
- **E2E Tests**: User journey from home to completion

### Manual Testing

1. **Voice Recognition Test**
   ```
   Input: "田中太郎と申します。14時から会議室Aで打ち合わせです。"
   Expected: Calendar check → Reservation confirmation → Entrance guidance
   ```

2. **Delivery Test**
   ```
   Input: "宅配便をお届けに来ました。"
   Expected: Direct guidance to service entrance
   ```

3. **Sales Test**
   ```
   Input: "営業でお伺いしました。"
   Expected: Polite rejection with company policy
   ```

## 🏗️ Development

### Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API endpoints
│   │   ├── session/       # OpenAI Realtime session creation
│   │   └── responses/     # Supervisor agent responses
│   ├── reception/         # Reception page
│   ├── page.tsx          # Home page
│   └── layout.tsx        # Root layout
├── components/            # React components
│   ├── ReceptionButton.tsx
│   ├── VoiceIndicator.tsx
│   └── StatusDisplay.tsx
├── lib/                   # Core logic
│   ├── agents/           # AI agent configurations
│   ├── auth/             # Google authentication
│   ├── tools/            # Calendar integration tools
│   └── utils/            # WebRTC utilities
└── types/                # TypeScript definitions
```

### Scripts

```bash
# Development
npm run dev              # Start development server
npm run build           # Build for production
npm run start           # Start production server

# Quality Assurance
npm run lint            # Run ESLint
npm run type-check      # Run TypeScript compiler
npm test                # Run test suite

# Utilities
npm run clean           # Clean build artifacts
npm run analyze         # Analyze bundle size
```

### Code Style

- **TypeScript**: Strict type checking enabled
- **ESLint**: Next.js recommended configuration
- **Prettier**: Code formatting (if configured)
- **Tailwind CSS**: Utility-first CSS framework

## 🚀 Deployment

### Production Build

```bash
# Build the application
npm run build

# Test the production build locally
npm run start
```

### Environment Setup

1. **Production Environment Variables**
   - Set all required environment variables
   - Use proper service account credentials
   - Configure correct calendar IDs

2. **HTTPS Configuration**
   - WebRTC requires HTTPS in production
   - Configure SSL certificates
   - Update NEXT_PUBLIC_APP_URL

3. **Security Considerations**
   - Never commit service account keys
   - Use environment variable injection
   - Implement proper CORS policies
   - Monitor API usage and rate limits

### Deployment Platforms

- **Vercel**: Native Next.js deployment with automatic HTTPS
- **Netlify**: Static site deployment with serverless functions
- **Docker**: Containerized deployment for any platform
- **AWS/GCP/Azure**: Cloud platform deployment

## 🔧 Troubleshooting

### Common Issues

1. **WebRTC Connection Fails**
   - Ensure HTTPS is configured
   - Check firewall and NAT settings
   - Verify browser microphone permissions

2. **Calendar API Errors**
   - Verify service account key format
   - Check calendar sharing permissions
   - Confirm API is enabled in Google Cloud

3. **Audio Quality Issues**
   - Check microphone hardware
   - Adjust browser audio settings
   - Test in different browsers

4. **Session Timeouts**
   - OpenAI sessions expire after 60 seconds
   - Implement proper session renewal
   - Handle reconnection scenarios

### Debug Mode

Enable debug logging:
```env
DEBUG=true
NODE_ENV=development
```

### Browser Compatibility

- **Chrome**: Full support (recommended)
- **Firefox**: Full support
- **Safari**: Full support (iOS 14.3+)
- **Edge**: Full support

## 📊 Monitoring

### Metrics to Track

- **Voice Recognition Accuracy**: Successful transcriptions
- **Calendar API Latency**: Response times
- **User Completion Rates**: Successful interactions
- **Error Rates**: Failed sessions or API calls

### Logging

- All interactions are logged for analysis
- Error details are captured for debugging
- Performance metrics are tracked

## 🔒 Security

### Data Privacy

- Voice data is processed by OpenAI (check their privacy policy)
- Calendar data is accessed read-only
- No persistent storage of visitor information

### Authentication

- Service account authentication for Google Calendar
- API key authentication for OpenAI
- No user authentication required

### Network Security

- HTTPS required for production
- API keys secured via environment variables
- CORS policies implemented

## 📝 API Documentation

### Session API

**POST** `/api/session`

Creates a new OpenAI Realtime API session.

Response:
```json
{
  "session_id": "string",
  "client_secret": "string", 
  "expires_at": 1234567890,
  "model": "gpt-4o-realtime-preview",
  "voice": "alloy"
}
```

### Responses API

**POST** `/api/responses`

Processes visitor input through the supervisor agent.

Request:
```json
{
  "visitor_input": "田中太郎と申します",
  "session_id": "optional"
}
```

Response:
```json
{
  "success": true,
  "visitor_info": { "name": "田中太郎", "purpose": "meeting" },
  "response_message": "田中太郎様の予約を確認しました",
  "reservation_found": true,
  "action_required": "guide_entrance"
}
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Run the test suite
6. Submit a pull request

## 📄 License

[Add your license information here]

## 🆘 Support

For technical support or questions:

1. Check the troubleshooting section
2. Review the API documentation
3. Check existing GitHub issues
4. Create a new issue with detailed information

---

**Built with ❤️ using Next.js, OpenAI Realtime API, and Google Calendar API**