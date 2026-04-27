import { useState, useRef, useEffect } from "react";
import "../styles/VoiceAgent.css";

export default function VoiceAgentDemo() {
  const [callId, setCallId] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [agentStatuses, setAgentStatuses] = useState([]);
  const [queueStatus, setQueueStatus] = useState(null);
  const messagesEndRef = useRef(null);

  const API_URL = "http://localhost:3001/api/voice";

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Fetch agent statuses
  const fetchAgentStatuses = async () => {
    try {
      const res = await fetch(`${API_URL}/agents/status`);
      const data = await res.json();
      setAgentStatuses(data.agents);
    } catch (error) {
      console.error("Failed to fetch agent statuses:", error);
    }
  };

  // Fetch queue status
  const fetchQueueStatus = async () => {
    try {
      const res = await fetch(`${API_URL}/queue/status`);
      const data = await res.json();
      setQueueStatus(data);
    } catch (error) {
      console.error("Failed to fetch queue status:", error);
    }
  };

  // Initialize call
  const initializeCall = async () => {
    try {
      setIsLoading(true);
      const newCallId = "call_" + Date.now();
      setCallId(newCallId);

      const res = await fetch(`${API_URL}/call/initialize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          callId: newCallId,
          callerInfo: { name: "User" },
        }),
      });

      const data = await res.json();

      setMessages([
        {
          type: "receptionist",
          text: data.greeting,
          timestamp: new Date(),
        },
      ]);

      setIsConnected(true);
      await fetchAgentStatuses();
      await fetchQueueStatus();

      // Play greeting audio if available
      if (data.voiceAudio) {
        playAudio(data.voiceAudio);
      }
    } catch (error) {
      console.error("Failed to initialize call:", error);
      alert("Failed to initialize call. Check server is running.");
    } finally {
      setIsLoading(false);
    }
  };

  // Send voice/text input
  const sendInput = async () => {
    if (!input.trim() || !callId) return;

    try {
      setIsLoading(true);

      // Add user message
      setMessages((prev) => [
        ...prev,
        {
          type: "user",
          text: input,
          timestamp: new Date(),
        },
      ]);

      const res = await fetch(`${API_URL}/call/voice-input`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          callId,
          input,
        }),
      });

      const data = await res.json();

      if (data.success) {
        // Add receptionist response
        setMessages((prev) => [
          ...prev,
          {
            type: "receptionist",
            text: data.response,
            timestamp: new Date(),
            transfer: data.transferPending,
            agent: data.transferAgent,
          },
        ]);

        // Play response audio
        if (data.voiceAudio) {
          playAudio(data.voiceAudio);
        }

        // Update statuses
        await fetchAgentStatuses();
        await fetchQueueStatus();
      }

      setInput("");
    } catch (error) {
      console.error("Failed to send input:", error);
      alert("Error sending message");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle DTMF (keypad)
  const handleDTMF = async (digit) => {
    if (!callId) return;

    try {
      setIsLoading(true);

      const res = await fetch(`${API_URL}/call/dtmf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          callId,
          digit,
        }),
      });

      const data = await res.json();

      // Add user action
      setMessages((prev) => [
        ...prev,
        {
          type: "user",
          text: `[Pressed ${digit}]`,
          timestamp: new Date(),
        },
      ]);

      if (data.success) {
        // Add receptionist response
        setMessages((prev) => [
          ...prev,
          {
            type: "receptionist",
            text: data.response,
            timestamp: new Date(),
            transfer: data.transferPending,
            agent: data.transferAgent,
          },
        ]);

        // Play response audio
        if (data.voiceAudio) {
          playAudio(data.voiceAudio);
        }

        await fetchAgentStatuses();
        await fetchQueueStatus();
      }
    } catch (error) {
      console.error("Failed to handle DTMF:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // End call
  const endCall = async () => {
    if (!callId) return;

    try {
      await fetch(`${API_URL}/call/end`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callId }),
      });

      setIsConnected(false);
      setCallId(null);
      setMessages([]);
      setInput("");
    } catch (error) {
      console.error("Failed to end call:", error);
    }
  };

  // Play audio
  const playAudio = (audioData) => {
    try {
      // audioData is base64 encoded audio
      const audio = new Audio(`data:audio/wav;base64,${audioData}`);
      audio.play().catch((e) => console.log("Audio play failed:", e));
    } catch (error) {
      console.error("Failed to play audio:", error);
    }
  };

  return (
    <div className="voice-agent-container">
      <div className="voice-agent-main">
        <div className="voice-header">
          <h1>📞 Voice Agent Receptionist</h1>
          <p>Call Transfer System</p>
        </div>

        {!isConnected ? (
          <div className="start-section">
            <button
              onClick={initializeCall}
              disabled={isLoading}
              className="btn-primary"
            >
              {isLoading ? "Initializing..." : "Start Call"}
            </button>
          </div>
        ) : (
          <>
            {/* Chat messages */}
            <div className="messages-container">
              {messages.map((msg, idx) => (
                <div key={idx} className={`message message-${msg.type}`}>
                  <div className="message-header">
                    {msg.type === "user" ? "📱 You" : "🤖 Receptionist"}
                    {msg.transfer && (
                      <span className="transfer-badge">
                        → Transferring to {msg.agent}
                      </span>
                    )}
                  </div>
                  <p>{msg.text}</p>
                  <span className="message-time">
                    {msg.timestamp.toLocaleTimeString()}
                  </span>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Input section */}
            <div className="input-section">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && sendInput()}
                placeholder="Type your message or describe your need..."
                disabled={isLoading}
              />
              <button onClick={sendInput} disabled={isLoading} className="btn-send">
                {isLoading ? "..." : "Send"}
              </button>
            </div>

            {/* DTMF keypad */}
            <div className="dtmf-section">
              <p>Or press a number:</p>
              <div className="dtmf-keypad">
                <button
                  onClick={() => handleDTMF("1")}
                  disabled={isLoading}
                  className="dtmf-btn"
                >
                  1️⃣ Medicare
                </button>
                <button
                  onClick={() => handleDTMF("2")}
                  disabled={isLoading}
                  className="dtmf-btn"
                >
                  2️⃣ MVA
                </button>
                <button
                  onClick={() => handleDTMF("3")}
                  disabled={isLoading}
                  className="dtmf-btn"
                >
                  3️⃣ Vodafone
                </button>
              </div>
            </div>

            {/* End call button */}
            <button onClick={endCall} className="btn-end-call">
              End Call
            </button>
          </>
        )}
      </div>

      {/* Sidebar - Agent & Queue Status */}
      {isConnected && (
        <div className="voice-agent-sidebar">
          <div className="status-section">
            <h3>Agent Status</h3>
            {agentStatuses.map((agent) => (
              <div key={agent.id} className="agent-status">
                <div className="agent-name">{agent.name}</div>
                <div className="agent-metrics">
                  <span className={`status-dot ${agent.available ? "available" : "busy"}`}></span>
                  <span>{agent.activeCount}/{agent.maxCapacity}</span>
                </div>
                <div className="utilization-bar">
                  <div
                    className="utilization-fill"
                    style={{ width: `${agent.utilizationPercent}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>

          {queueStatus && queueStatus.length > 0 && (
            <div className="queue-section">
              <h3>Queue ({queueStatus.length})</h3>
              {queueStatus.calls.map((call, idx) => (
                <div key={idx} className="queue-item">
                  <div>Position #{call.position}</div>
                  <div className="wait-time">Wait: {call.waitTime}s</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
