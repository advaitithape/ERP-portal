import { useState, useEffect, useRef } from "react";
import API from "../api/axios";
import { getLocation } from "../api/device";

export default function TeacherDashboard() {
  const [tab, setTab] = useState("generate");
  const [subject, setSubject] = useState("");
  const [className, setClassName] = useState("FE");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [activeSession, setActiveSession] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [sessions, setSessions] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [manualSession, setManualSession] = useState("");
  const [msg, setMsg] = useState("");
  const timerRef = useRef(null);

  useEffect(() => {
    if (tab === "sessions") fetchSessions();
    if (tab === "manual") { fetchSessions(); fetchStudents(); }
  }, [tab]);

  useEffect(() => {
    if (activeSession) {
      timerRef.current = setInterval(() => {
        const left = Math.max(0, Math.round((new Date(activeSession.expires_at) - Date.now()) / 1000));
        setTimeLeft(left);
        if (left === 0) { clearInterval(timerRef.current); setActiveSession(null); }
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [activeSession]);

  const generateQR = async () => {
    if (!subject.trim()) return setMsg("Enter a subject");
    setMsg("");
    try {
      const { latitude, longitude } = await getLocation();
      const { data } = await API.post("/sessions/", { subject, class_name: className, start_time: startTime, end_time: endTime, latitude, longitude });
      setActiveSession(data);
      setTimeLeft(60);
    } catch (err) {
      setMsg(err.response?.data?.detail || err.message);
    }
  };

  const fetchSessions = async () => {
    const { data } = await API.get("/sessions/my");
    setSessions(data);
  };

  const fetchStudents = async () => {
    const { data } = await API.get("/auth/users?role=student");
    setStudents(data);
  };

  const viewAttendance = async (sessionId) => {
    const { data } = await API.get(`/sessions/${sessionId}/attendance`);
    setAttendance(data);
    setTab("view");
  };

  const submitManual = async () => {
    if (!manualSession || selectedStudents.length === 0) return setMsg("Select session and students");
    try {
      const { data } = await API.post("/sessions/manual-attendance", {
        session_id: manualSession,
        student_ids: selectedStudents,
      });
      setMsg(`✅ Marked ${data.marked} students`);
      setSelectedStudents([]);
    } catch (err) {
      setMsg("❌ " + (err.response?.data?.detail || "Error"));
    }
  };

  const logout = () => { localStorage.clear(); window.location.href = "/"; };

  const toggleStudent = (id) =>
    setSelectedStudents((prev) => prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]);

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h2>👨‍🏫 Teacher Dashboard — {localStorage.getItem("name")}</h2>
        <button onClick={logout} style={styles.logoutBtn}>Logout</button>
      </div>

      <div style={styles.tabs}>
        {[["generate", "Generate QR"], ["sessions", "My Sessions"], ["manual", "Manual Attendance"]].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} style={{ ...styles.tab, ...(tab === key ? styles.activeTab : {}) }}>{label}</button>
        ))}
      </div>

      {/* Generate QR Tab */}
      {tab === "generate" && (
        <div style={styles.card}>
          <h3>Generate Attendance QR</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
            <div>
              <label style={styles.label}>Subject</label>
              <input style={styles.input} placeholder="e.g. Data Structures"
                value={subject} onChange={(e) => setSubject(e.target.value)} />
            </div>
            <div>
              <label style={styles.label}>Class</label>
              <select style={styles.input} value={className} onChange={(e) => setClassName(e.target.value)}>
                {["FE","SE","TE","BE"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label style={styles.label}>Start Time</label>
              <input style={styles.input} type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </div>
            <div>
              <label style={styles.label}>End Time</label>
              <input style={styles.input} type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
          </div>
          <button style={{ ...styles.btn, width: "100%" }} onClick={generateQR}>Generate QR</button>
          {msg && <p style={{ color: "red" }}>{msg}</p>}
          {activeSession && (
            <div style={styles.qrBox}>
              <div style={{ fontSize: 48, fontWeight: "bold", color: timeLeft < 15 ? "#e53e3e" : "#38a169" }}>
                {timeLeft}s
              </div>
              <p style={{ margin: "8px 0", fontWeight: 600 }}>{activeSession.subject}</p>
              <img src={`data:image/png;base64,${activeSession.qr_image_b64}`}
                alt="QR Code" style={{ width: 220, height: 220, border: "4px solid #4f46e5", borderRadius: 8 }} />
              <p style={{ fontSize: 12, color: "#666", marginTop: 8 }}>Students scan this QR within {timeLeft}s</p>
            </div>
          )}
        </div>
      )}

      {/* Sessions Tab */}
      {tab === "sessions" && (
        <div style={styles.card}>
          <h3>My Sessions</h3>
          {sessions.map((s) => (
            <div key={s.id} style={styles.listItem}>
              <div>
                <strong>{s.subject}</strong>
                <div style={{ fontSize: 12, color: "#666" }}>{new Date(s.created_at).toLocaleString()} {s.class_name && `• ${s.class_name}`} {s.start_time && `• ${s.start_time} - ${s.end_time}`}</div>
              </div>
              <button style={styles.viewBtn} onClick={() => viewAttendance(s.id)}>View Attendance</button>
            </div>
          ))}
        </div>
      )}

      {/* Attendance View */}
      {tab === "view" && (
        <div style={styles.card}>
          <button onClick={() => setTab("sessions")} style={{ marginBottom: 12, cursor: "pointer" }}>← Back</button>
          <h3>Attendance Records ({attendance.length})</h3>
          {attendance.map((r) => (
            <div key={r.id} style={styles.listItem}>
              <div>
                <strong>{r.student_name}</strong> {r.roll_number && <span style={{ color: "#666" }}>({r.roll_number})</span>}
                <div style={{ fontSize: 12, color: "#666" }}>{new Date(r.timestamp).toLocaleString()} • {r.method}</div>
              </div>
            </div>
          ))}
          {attendance.length === 0 && <p style={{ color: "#666" }}>No attendance records yet.</p>}
        </div>
      )}

      {/* Manual Attendance Tab */}
      {tab === "manual" && (
        <div style={styles.card}>
          <h3>Manual Attendance</h3>
          <select style={styles.input} value={manualSession} onChange={(e) => setManualSession(e.target.value)}>
            <option value="">Select Session</option>
            {sessions.map((s) => <option key={s.id} value={s.id}>{s.subject} — {new Date(s.created_at).toLocaleString()}</option>)}
          </select>
          <p style={{ fontWeight: 600, marginBottom: 8 }}>Select Students:</p>
          <div style={styles.checkList}>
            {students.map((s) => (
              <label key={s.id} style={styles.checkItem}>
                <input type="checkbox" checked={selectedStudents.includes(s.id)}
                  onChange={() => toggleStudent(s.id)} />
                {s.name} {s.roll_number && `(${s.roll_number})`}
              </label>
            ))}
          </div>
          {msg && <p style={{ color: msg.startsWith("✅") ? "green" : "red" }}>{msg}</p>}
          <button style={styles.btn} onClick={submitManual}>Mark Attendance</button>
        </div>
      )}
    </div>
  );
}

const styles = {
  page: { padding: 24, maxWidth: 900, margin: "0 auto", fontFamily: "sans-serif" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  tabs: { display: "flex", gap: 8, marginBottom: 20 },
  tab: { padding: "8px 20px", border: "1px solid #cbd5e0", borderRadius: 8, cursor: "pointer", background: "#fff" },
  activeTab: { background: "#4f46e5", color: "#fff", border: "1px solid #4f46e5" },
  card: { background: "#fff", padding: 24, borderRadius: 12, boxShadow: "0 2px 10px rgba(0,0,0,0.08)" },
  input: { width: "100%", padding: "9px 12px", marginBottom: 12, border: "1px solid #cbd5e0", borderRadius: 8, fontSize: 14, boxSizing: "border-box" },
  label: { display: "block", fontSize: 13, fontWeight: 600, color: "#475569", marginBottom: 6 },
  btn: { padding: "10px 20px", background: "#4f46e5", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer" },
  logoutBtn: { padding: "8px 16px", background: "#e53e3e", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer" },
  qrBox: { display: "flex", flexDirection: "column", alignItems: "center", padding: 20, background: "#f7fafc", borderRadius: 12 },
  listItem: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 0", borderBottom: "1px solid #f0f0f0" },
  viewBtn: { padding: "6px 14px", background: "#ebf4ff", color: "#3182ce", border: "none", borderRadius: 6, cursor: "pointer" },
  checkList: { maxHeight: 250, overflowY: "auto", marginBottom: 12, border: "1px solid #e2e8f0", borderRadius: 8, padding: 12 },
  checkItem: { display: "flex", alignItems: "center", gap: 8, padding: "6px 0", cursor: "pointer" },
};
