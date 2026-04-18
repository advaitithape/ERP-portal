import { useState, useEffect, useRef } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";
import API from "../api/axios";
import { getDeviceId, getLocation } from "../api/device";

export default function StudentDashboard() {
  const [tab, setTab] = useState("scan");
  const [scanResult, setScanResult] = useState(null);
  const [scanError, setScanError] = useState("");
  const [records, setRecords] = useState([]);
  const [stats, setStats] = useState({});
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef(null);

  const fileRef = useRef(null);

  useEffect(() => {
    if (tab === "history") fetchHistory();
    if (tab === "scan" && !scanning) startScanner();
    return () => stopScanner();
  }, [tab]);

  const startScanner = () => {
    setScanning(true);
    setScanResult(null);
    setScanError("");
    setTimeout(() => {
      if (document.getElementById("qr-reader")) {
        scannerRef.current = new Html5QrcodeScanner("qr-reader", { fps: 10, qrbox: 250 }, false);
        scannerRef.current.render(onScanSuccess, onScanError);
      }
    }, 100);
  };

  const stopScanner = () => {
    if (scannerRef.current) {
      scannerRef.current.clear().catch(() => {});
      scannerRef.current = null;
    }
    setScanning(false);
  };

  const onScanSuccess = async (decodedText) => {
    stopScanner();
    setScanError("");
    await submitToken(decodedText);
  };

  const submitToken = async (token) => {
    try {
      const { latitude, longitude } = await getLocation();
      const { data } = await API.post("/attendance/mark", {
        qr_token: token,
        device_id: getDeviceId(),
        latitude,
        longitude,
      });
      setScanResult({ success: true, message: data.message, subject: data.subject });
    } catch (err) {
      setScanResult({ success: false, message: err.response?.data?.detail || err.message });
    }
  };

  const onUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    stopScanner();
    setScanResult(null);
    const { Html5Qrcode } = await import("html5-qrcode");
    const reader = new Html5Qrcode("qr-upload-region");
    try {
      const result = await reader.scanFile(file, true);
      await submitToken(result);
    } catch {
      setScanResult({ success: false, message: "Could not read QR from image" });
    }
  };

  const onScanError = () => {}; // suppress continuous errors

  const fetchHistory = async () => {
    const { data } = await API.get("/attendance/my");
    setRecords(data.records);
    setStats(data.stats);
  };

  const logout = () => { localStorage.clear(); window.location.href = "/"; };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h2>🎓 Student — {localStorage.getItem("name")}</h2>
        <button onClick={logout} style={styles.logoutBtn}>Logout</button>
      </div>

      <div style={styles.tabs}>
        {[["scan", "Scan QR"], ["history", "My Attendance"]].map(([key, label]) => (
          <button key={key} onClick={() => { stopScanner(); setTab(key); }}
            style={{ ...styles.tab, ...(tab === key ? styles.activeTab : {}) }}>{label}</button>
        ))}
      </div>

      {/* Scan Tab */}
      {tab === "scan" && (
        <div style={styles.card}>
          <h3>Scan Attendance QR Code</h3>
          {!scanResult && (
            <>
              <div id="qr-reader" style={{ width: "100%" }} />
              <div id="qr-upload-region" style={{ display: "none" }} />
              <div style={{ textAlign: "center", margin: "16px 0", color: "#94a3b8" }}>— or —</div>
              <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={onUpload} />
              <button style={{ ...styles.btn, width: "100%", background: "#0f172a" }} onClick={() => fileRef.current.click()}>
                📁 Upload QR Screenshot
              </button>
            </>
          )}
          {scanResult && (
            <div style={{ ...styles.resultBox, background: scanResult.success ? "#f0fff4" : "#fff5f5", border: `2px solid ${scanResult.success ? "#38a169" : "#e53e3e"}` }}>
              <div style={{ fontSize: 40 }}>{scanResult.success ? "✅" : "❌"}</div>
              <p style={{ fontWeight: 600, color: scanResult.success ? "#276749" : "#c53030" }}>{scanResult.message}</p>
              {scanResult.subject && <p style={{ color: "#666" }}>Subject: {scanResult.subject}</p>}
              <button style={styles.btn} onClick={startScanner}>Scan Again</button>
            </div>
          )}
          {scanError && <p style={{ color: "red" }}>{scanError}</p>}
        </div>
      )}

      {/* History Tab */}
      {tab === "history" && (
        <div>
          {/* Stats */}
          {Object.keys(stats).length > 0 && (
            <div style={styles.statsGrid}>
              {Object.entries(stats).map(([subj, count]) => (
                <div key={subj} style={styles.statCard}>
                  <div style={{ fontSize: 28, fontWeight: "bold", color: "#4f46e5" }}>{count}</div>
                  <div style={{ fontSize: 13, color: "#666" }}>{subj}</div>
                </div>
              ))}
            </div>
          )}
          <div style={styles.card}>
            <h3>Attendance History ({records.length})</h3>
            {records.map((r) => (
              <div key={r.id} style={styles.listItem}>
                <div>
                  <strong>{r.subject}</strong>
                  <div style={{ fontSize: 12, color: "#666" }}>{new Date(r.timestamp).toLocaleString()} • {r.method}</div>
                </div>
                <span style={{ ...styles.badge, background: r.method === "qr" ? "#ebf4ff" : "#fef3c7", color: r.method === "qr" ? "#3182ce" : "#92400e" }}>
                  {r.method.toUpperCase()}
                </span>
              </div>
            ))}
            {records.length === 0 && <p style={{ color: "#666" }}>No attendance records yet.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  page: { padding: 24, maxWidth: 700, margin: "0 auto", fontFamily: "sans-serif" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  tabs: { display: "flex", gap: 8, marginBottom: 20 },
  tab: { padding: "8px 20px", border: "1px solid #cbd5e0", borderRadius: 8, cursor: "pointer", background: "#fff" },
  activeTab: { background: "#4f46e5", color: "#fff", border: "1px solid #4f46e5" },
  card: { background: "#fff", padding: 24, borderRadius: 12, boxShadow: "0 2px 10px rgba(0,0,0,0.08)", marginBottom: 16 },
  btn: { marginTop: 12, padding: "10px 24px", background: "#4f46e5", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer" },
  logoutBtn: { padding: "8px 16px", background: "#e53e3e", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer" },
  resultBox: { display: "flex", flexDirection: "column", alignItems: "center", padding: 24, borderRadius: 12 },
  statsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 12, marginBottom: 16 },
  statCard: { background: "#fff", padding: 16, borderRadius: 10, textAlign: "center", boxShadow: "0 2px 8px rgba(0,0,0,0.07)" },
  listItem: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 0", borderBottom: "1px solid #f0f0f0" },
  badge: { padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600 },
};
