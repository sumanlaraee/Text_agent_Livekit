# Voice Agent Receptionist System

A complete receptionist voice agent that handles incoming calls, detects customer intent, and intelligently transfers calls to the appropriate agent.

## Features

✅ **Voice Recognition & Synthesis**
- Speech-to-text via Deepgram
- Text-to-speech for natural responses

✅ **Intelligent Agent Routing**
- Auto-detect customer intent (Medicare, MVA, Vodafone)
- DTMF (keypad) support for traditional IVR
- Queue management when agents are busy

✅ **Multi-Agent Support**
- Medicare Insurance Agent
- MVA (Motor Vehicle Administration) Agent
- Vodafone Telecom Agent

✅ **Call Management**
- Session tracking and transcripts
- Agent capacity management
- Queue positioning and wait time estimates

## API Endpoints

### Call Management

#### Initialize Call
```bash
POST /api/voice/call/initialize
Content-Type: application/json

{
  "callId": "call_12345",
  "callerInfo": {
    "phoneNumber": "+1-555-1234",
    "name": "John Doe"
  }
}
```

**Response:**
```json
{
  "sessionId": "call_12345",
  "greeting": "Hello! Welcome to our service center. How can I help you today?",
  "voiceAudio": "<base64_audio_data>"
}
```

#### Handle Voice Input
```bash
POST /api/voice/call/voice-input
Content-Type: application/json

{
  "callId": "call_12345",
  "input": "I need to speak with someone about Medicare insurance"
}
```

**Response:**
```json
{
  "success": true,
  "response": "Great! I'm transferring you to our Medicare Insurance Agent right now.",
  "voiceAudio": "<base64_audio_data>",
  "transferPending": true,
  "transferAgent": "medicare"
}
```

#### Handle DTMF Input
```bash
POST /api/voice/call/dtmf
Content-Type: application/json

{
  "callId": "call_12345",
  "digit": "1"
}
```

**Response:**
```json
{
  "success": true,
  "response": "Transferring you to our Medicare Insurance Agent...",
  "voiceAudio": "<base64_audio_data>",
  "transferPending": true,
  "transferAgent": "medicare"
}
```

#### End Call
```bash
POST /api/voice/call/end
Content-Type: application/json

{
  "callId": "call_12345"
}
```

### Monitoring & Status

#### Get Session Info
```bash
GET /api/voice/call/call_12345
```

#### Get All Active Calls
```bash
GET /api/voice/calls/active
```

#### Get Agent Status
```bash
GET /api/voice/agents/status
```

**Response:**
```json
{
  "agents": [
    {
      "id": "medicare_001",
      "name": "Medicare Insurance Agent",
      "status": "available",
      "activeCount": 2,
      "maxCapacity": 5,
      "available": true,
      "utilizationPercent": 40
    },
    {
      "id": "mva_001",
      "name": "MVA Agent",
      "status": "available",
      "activeCount": 3,
      "maxCapacity": 3,
      "available": false,
      "utilizationPercent": 100
    },
    {
      "id": "vodafone_001",
      "name": "Vodafone Agent",
      "status": "available",
      "activeCount": 1,
      "maxCapacity": 5,
      "available": true,
      "utilizationPercent": 20
    }
  ]
}
```

#### Get Queue Status
```bash
GET /api/voice/queue/status
```

**Response:**
```json
{
  "length": 2,
  "calls": [
    {
      "position": 1,
      "callId": "call_12345",
      "agentType": "medicare",
      "waitTime": 45
    },
    {
      "position": 2,
      "callId": "call_12346",
      "agentType": "mva",
      "waitTime": 15
    }
  ]
}
```

#### Set Agent Status
```bash
POST /api/voice/agents/status
Content-Type: application/json

{
  "agentType": "medicare",
  "status": "available"
}
```

## Agent Types

### 1. Medicare Insurance Agent
- **ID:** `medicare_001`
- **Max Capacity:** 5 concurrent calls
- **Purpose:** Handle Medicare insurance inquiries and support

### 2. MVA Agent
- **ID:** `mva_001`
- **Max Capacity:** 3 concurrent calls
- **Purpose:** Motor vehicle administration services

### 3. Vodafone Agent
- **ID:** `vodafone_001`
- **Max Capacity:** 5 concurrent calls
- **Purpose:** Telecom services and billing support

## Call Flow Example

```
Caller → Receptionist → Voice Recognition → Intent Detection
    ↓
    ├─ Medicare → Medicare Agent
    ├─ MVA → MVA Agent
    └─ Vodafone → Vodafone Agent

If Agent Busy → Queue → Wait for availability → Transfer
```

## Installation

1. **Install Dependencies**
```bash
cd server
npm install axios
```

2. **Environment Variables** (already in .env)
```
LIVEKIT_API_KEY=your_key
LIVEKIT_API_SECRET=your_secret
deepgram_api_key=your_key
grok_api_key=your_key
PORT=3001
```

3. **Start Server**
```bash
npm run dev
```

## Usage Example (Client Side)

```javascript
// Initialize call
const initResponse = await fetch('http://localhost:3001/api/voice/call/initialize', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    callId: 'call_' + Date.now(),
    callerInfo: { name: 'John Doe' }
  })
});

// Handle user input
const inputResponse = await fetch('http://localhost:3001/api/voice/call/voice-input', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    callId: 'call_12345',
    input: 'I need Medicare insurance help'
  })
});

// Get agent status
const statusResponse = await fetch('http://localhost:3001/api/voice/agents/status');
const agentStatuses = await statusResponse.json();
```

## Queue Management

- **Automatic queueing** when all agents are busy
- **Position tracking** - callers know their position
- **Estimated wait time** - based on call duration averages
- **Automatic assignment** - next available agent takes queued call
- **Priority support** - can set priority levels

## Error Handling

All endpoints return proper HTTP status codes:
- `200` - Success
- `400` - Bad request (missing required fields)
- `404` - Session/Agent not found
- `500` - Server error

## Monitoring Dashboard

Check system status:
```bash
GET /api/status
```

This will show you if the voice agent receptionist is active and ready to receive calls.
