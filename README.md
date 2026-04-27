# LiveChat — Real-time WebRTC Messaging via LiveKit

A peer-to-peer messaging app using LiveKit for WebRTC signaling and data channels.

```
┌─────────────┐     WebSocket/WebRTC      ┌──────────────────────────────┐
│   Browser A │ ◄────────────────────────► │   LiveKit Server             │
│  (React app)│                            │   178.128.228.142:7880       │
└─────────────┘                            └──────────────────────────────┘
                                                        ▲
┌─────────────┐     WebSocket/WebRTC                   │
│   Browser B │ ◄──────────────────────────────────────┘
│  (React app)│
└─────────────┘
       ▲
       │  Token request (HTTP)
       ▼
┌─────────────┐
│  Node Server│  (generates JWT tokens)
│  :3001      │
└─────────────┘
```

## Step 1 — Set Up Your LiveKit Server

SSH into your server and install LiveKit:

```bash
ssh root@178.128.228.142

# Download and install LiveKit server
curl -sSL https://get.livekit.io | bash

# Generate a config file with API keys
livekit-server generate-keys
# This outputs:
#   API Key: <your-key>
#   API Secret: <your-secret>
# SAVE THESE!

# Create a config file
cat > /etc/livekit.yaml << EOF
port: 7880
rtc:
  tcp_port: 7881
  port_range_start: 50000
  port_range_end: 60000
  use_external_ip: true
keys:
  devkey: secret
EOF

# Start LiveKit server
livekit-server --config /etc/livekit.yaml

# (Optional) Run as a systemd service so it persists:
# See: https://docs.livekit.io/home/self-hosting/deployment/
```

**Firewall — open these ports on your DigitalOcean droplet:**
| Port  | Protocol | Purpose              |
|-------|----------|----------------------|
| 7880  | TCP      | LiveKit WebSocket    |
| 7881  | TCP      | RTC/TCP fallback     |
| 50000-60000 | UDP | WebRTC media   |

```bash
# On the server:
ufw allow 7880/tcp
ufw allow 7881/tcp
ufw allow 50000:60000/udp
```

---

## Step 2 — Configure the Token Server

Edit `server/.env` with your actual LiveKit credentials:

```env
LIVEKIT_API_KEY=devkey        # From "generate-keys" above
LIVEKIT_API_SECRET=secret     # From "generate-keys" above
PORT=3001
```

---

## Step 3 — Run Locally

Open **two terminals**:

**Terminal 1 — Token Server:**
```bash
cd server
npm install
npm start
# Server running on http://localhost:3001
```

**Terminal 2 — React Frontend:**
```bash
cd client
npm install
npm run dev
# App running on http://localhost:5173
```

Open `http://localhost:5173` in two browser tabs, pick different usernames, same room name → you're chatting!

---

## Step 4 — Deploy to Production (Optional)

**Deploy token server on your LiveKit droplet:**
```bash
scp -r server/ root@178.128.228.142:/opt/livechat-server
ssh root@178.128.228.142
cd /opt/livechat-server
npm install
# Install PM2 for process management:
npm install -g pm2
pm2 start index.js --name livechat-server
pm2 save
```

**Build & serve the frontend:**
```bash
# In client/ folder locally:
npm run build
# Upload dist/ to your server or any static host (Vercel, Netlify, etc.)
```

Update `LIVEKIT_URL` in `client/src/App.jsx` to `ws://178.128.228.142:7880` (already set!).
Update the token server URL in `App.jsx` to point to your deployed server.

---

## Project Structure

```
livekit-chat/
├── server/
│   ├── index.js        # Express token server (generates JWT)
│   ├── .env            # API key & secret (DO NOT commit!)
│   └── package.json
└── client/
    ├── index.html
    ├── vite.config.js  # Proxies /token → localhost:3001 in dev
    └── src/
        ├── main.jsx    # React entry
        ├── App.jsx     # Join screen + Chat room logic
        ├── App.css     # Dark terminal aesthetic
        └── index.css   # Global styles
```

## How it Works

1. User enters username + room name → frontend calls `POST /token`
2. Token server creates a signed JWT using LiveKit server SDK
3. Frontend uses the JWT to connect to the LiveKit server via WebSocket
4. LiveKit establishes WebRTC peer connections between participants in the same room
5. Messages are sent via LiveKit's **data channels** (reliable UDP) — no server relay for message content
6. LiveKit server handles signaling (ICE, SDP exchange) and NAT traversal (TURN/STUN)
