import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Room, RoomEvent, DataPacket_Kind, ConnectionState } from 'livekit-client'
import './App.css'

// ── Config ──────────────────────────────────────────────────────────────────
const LIVEKIT_URL = 'ws://178.128.228.142:7880'
const TOKEN_SERVER = 'http://192.168.10.48:3001/token'

// ── Helpers ──────────────────────────────────────────────────────────────────
function timestamp() {
  return new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function randomColor(seed) {
  const colors = ['#a855f7','#22c55e','#f59e0b','#3b82f6','#ec4899','#06b6d4','#f97316','#84cc16']
  let hash = 0
  for (let i = 0; i < seed.length; i++) hash = seed.charCodeAt(i) + ((hash << 5) - hash)
  return colors[Math.abs(hash) % colors.length]
}

// ── JoinScreen ────────────────────────────────────────────────────────────────
function JoinScreen({ onJoin }) {
  const [username, setUsername] = useState('')
  const [room, setRoom] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleJoin = async (e) => {
    e.preventDefault()
    if (!username.trim() || !room.trim()) return
    setLoading(true)
    setError('')
    try {
      await onJoin(username.trim(), room.trim())
    } catch (err) {
      setError(err.message || 'Failed to connect')
      setLoading(false)
    }
  }

  return (
    <div className="join-screen">
      <div className="join-bg">
        {Array.from({ length: 20 }).map((_, i) => (
          <div key={i} className="grid-line-h" style={{ top: `${i * 5}%` }} />
        ))}
        {Array.from({ length: 20 }).map((_, i) => (
          <div key={i} className="grid-line-v" style={{ left: `${i * 5}%` }} />
        ))}
      </div>

      <div className="join-card">
        <div className="join-header">
          <div className="logo-mark">
            <span className="logo-bracket">[</span>
            <span className="logo-text">LC</span>
            <span className="logo-bracket">]</span>
          </div>
          <h1 className="join-title">LiveChat</h1>
          <p className="join-subtitle">WebRTC · Peer-to-Peer · Encrypted</p>
        </div>

        <form onSubmit={handleJoin} className="join-form">
          <div className="field">
            <label className="field-label">
              <span className="label-prefix">01</span> USERNAME
            </label>
            <input
              className="field-input"
              type="text"
              placeholder="e.g. alice"
              value={username}
              onChange={e => setUsername(e.target.value)}
              maxLength={30}
              autoFocus
            />
          </div>

          <div className="field">
            <label className="field-label">
              <span className="label-prefix">02</span> ROOM NAME
            </label>
            <input
              className="field-input"
              type="text"
              placeholder="e.g. general"
              value={room}
              onChange={e => setRoom(e.target.value)}
              maxLength={30}
            />
          </div>

          {error && <div className="join-error">⚠ {error}</div>}

          <button
            type="submit"
            className={`join-btn ${loading ? 'loading' : ''}`}
            disabled={loading || !username.trim() || !room.trim()}
          >
            {loading ? (
              <span className="btn-loading">
                <span className="dot-anim">CONNECTING</span>
                <span className="dots"><span>.</span><span>.</span><span>.</span></span>
              </span>
            ) : (
              '→ ENTER ROOM'
            )}
          </button>
        </form>

        <div className="join-footer">
          <span className="status-dot green" />
          <span className="status-text">Server: {LIVEKIT_URL}</span>
        </div>
      </div>
    </div>
  )
}

// ── ChatRoom ──────────────────────────────────────────────────────────────────
function ChatRoom({ room, username, roomName, onLeave }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [participants, setParticipants] = useState([])
  const [connState, setConnState] = useState('connected')
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => { scrollToBottom() }, [messages])

  const addSystemMessage = useCallback((text) => {
    setMessages(prev => [...prev, {
      id: Date.now() + Math.random(),
      type: 'system',
      text,
      time: timestamp()
    }])
  }, [])

  const updateParticipants = useCallback(() => {
    const parts = []
    // Add local participant
    parts.push({ identity: username, isLocal: true })
    // Add remote participants
    room.remoteParticipants.forEach(p => {
      parts.push({ identity: p.identity, isLocal: false })
    })
    setParticipants(parts)
  }, [room, username])

  useEffect(() => {
    // Initial participants
    updateParticipants()
    addSystemMessage(`You joined #${roomName}`)

    const decoder = new TextDecoder()

    // Data received (incoming messages)
    const handleData = (payload, participant) => {
      try {
        const text = decoder.decode(payload)
        const msg = JSON.parse(text)
        setMessages(prev => [...prev, {
          id: Date.now() + Math.random(),
          type: 'chat',
          sender: participant?.identity || 'unknown',
          text: msg.text,
          time: msg.time || timestamp()
        }])
      } catch (err) {
        console.error('Failed to parse message:', err)
      }
    }

    const handleParticipantConnected = (p) => {
      updateParticipants()
      addSystemMessage(`${p.identity} joined the room`)
    }

    const handleParticipantDisconnected = (p) => {
      updateParticipants()
      addSystemMessage(`${p.identity} left the room`)
    }

    const handleConnectionStateChanged = (state) => {
      setConnState(state)
      if (state === ConnectionState.Reconnecting) addSystemMessage('Reconnecting...')
      if (state === ConnectionState.Connected) addSystemMessage('Reconnected!')
    }

    room.on(RoomEvent.DataReceived, handleData)
    room.on(RoomEvent.ParticipantConnected, handleParticipantConnected)
    room.on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected)
    room.on(RoomEvent.ConnectionStateChanged, handleConnectionStateChanged)

    return () => {
      room.off(RoomEvent.DataReceived, handleData)
      room.off(RoomEvent.ParticipantConnected, handleParticipantConnected)
      room.off(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected)
      room.off(RoomEvent.ConnectionStateChanged, handleConnectionStateChanged)
    }
  }, [room, username, roomName, addSystemMessage, updateParticipants])

  const sendMessage = async (e) => {
    e.preventDefault()
    const text = input.trim()
    if (!text) return

    const msg = { text, time: timestamp() }
    const encoder = new TextEncoder()
    const data = encoder.encode(JSON.stringify(msg))

    try {
      await room.localParticipant.publishData(data, { reliable: true })
      setMessages(prev => [...prev, {
        id: Date.now() + Math.random(),
        type: 'chat',
        sender: username,
        text,
        time: msg.time,
        isLocal: true
      }])
      setInput('')
      inputRef.current?.focus()
    } catch (err) {
      console.error('Failed to send:', err)
      addSystemMessage('Failed to send message')
    }
  }

  const handleLeave = async () => {
    await room.disconnect()
    onLeave()
  }

  return (
    <div className="chat-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="room-badge">
            <span className="hash">#</span>
            <span className="room-name-text">{roomName}</span>
          </div>
          <div className={`conn-indicator ${connState === ConnectionState.Connected ? 'conn-ok' : 'conn-bad'}`}>
            <span className="conn-dot" />
            <span className="conn-label">{connState === ConnectionState.Connected ? 'LIVE' : connState.toUpperCase()}</span>
          </div>
        </div>

        <div className="sidebar-section">
          <div className="section-label">PARTICIPANTS ({participants.length})</div>
          <ul className="participant-list">
            {participants.map(p => (
              <li key={p.identity} className="participant-item">
                <span className="participant-dot" style={{ background: randomColor(p.identity) }} />
                <span className="participant-name">{p.identity}</span>
                {p.isLocal && <span className="you-tag">you</span>}
              </li>
            ))}
          </ul>
        </div>

        <button className="leave-btn" onClick={handleLeave}>
          ← LEAVE ROOM
        </button>
      </aside>

      {/* Main chat area */}
      <main className="chat-main">
        <div className="chat-topbar">
          <span className="topbar-room">
            <span className="hash-big">#</span>{roomName}
          </span>
          <span className="topbar-info">WebRTC via LiveKit · {participants.length} online</span>
        </div>

        <div className="messages-area">
          {messages.length === 0 && (
            <div className="empty-state">
              <div className="empty-icon">◈</div>
              <div className="empty-text">No messages yet. Say hello!</div>
            </div>
          )}

          {messages.map(msg => (
            msg.type === 'system' ? (
              <div key={msg.id} className="msg-system">
                <span className="msg-system-time">{msg.time}</span>
                <span className="msg-system-text">— {msg.text}</span>
              </div>
            ) : (
              <div key={msg.id} className={`msg ${msg.isLocal ? 'msg-local' : 'msg-remote'}`}>
                <div className="msg-meta">
                  <span className="msg-sender" style={{ color: randomColor(msg.sender) }}>
                    {msg.isLocal ? 'YOU' : msg.sender}
                  </span>
                  <span className="msg-time">{msg.time}</span>
                </div>
                <div className="msg-bubble">
                  <span className="msg-text">{msg.text}</span>
                </div>
              </div>
            )
          ))}
          <div ref={messagesEndRef} />
        </div>

        <form className="input-area" onSubmit={sendMessage}>
          <div className="input-prompt">
            <span className="prompt-user" style={{ color: randomColor(username) }}>{username}</span>
            <span className="prompt-arrow">❯</span>
          </div>
          <input
            ref={inputRef}
            className="msg-input"
            type="text"
            placeholder={`Message #${roomName}...`}
            value={input}
            onChange={e => setInput(e.target.value)}
            maxLength={500}
            autoFocus
          />
          <button type="submit" className="send-btn" disabled={!input.trim()}>
            SEND
          </button>
        </form>
      </main>
    </div>
  )
}

// ── App (root) ────────────────────────────────────────────────────────────────
export default function App() {
  const [screen, setScreen] = useState('join') // 'join' | 'chat'
  const [livekitRoom, setLivekitRoom] = useState(null)
  const [username, setUsername] = useState('')
  const [roomName, setRoomName] = useState('')

  const handleJoin = async (user, room) => {
    // 1. Get token from our backend
    const res = await fetch(TOKEN_SERVER, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomName: room, username: user })
    })

    if (!res.ok) {
      const err = await res.json()
      throw new Error(err.error || 'Token request failed')
    }

    const { token } = await res.json()

    // 2. Create and connect LiveKit room
    const lkRoom = new Room({
      adaptiveStream: true,
      dynacast: true,
    })

    await lkRoom.connect(LIVEKIT_URL, token)

    setLivekitRoom(lkRoom)
    setUsername(user)
    setRoomName(room)
    setScreen('chat')
  }

  const handleLeave = () => {
    setLivekitRoom(null)
    setScreen('join')
  }

  if (screen === 'chat' && livekitRoom) {
    return (
      <ChatRoom
        room={livekitRoom}
        username={username}
        roomName={roomName}
        onLeave={handleLeave}
      />
    )
  }

  return <JoinScreen onJoin={handleJoin} />
}
