import { useState, useEffect } from "react";
import API from "../api/axios";

const CLASSES = ["FE", "SE", "TE", "BE"];

const initStudent = { name: "", email: "", roll_number: "", class_name: "FE" };
const initTeacher = { name: "", email: "", subject: "", employee_id: "" };

export default function AdminDashboard() {
  const [tab, setTab] = useState("students");
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [studentForm, setStudentForm] = useState(initStudent);
  const [teacherForm, setTeacherForm] = useState(initTeacher);
  const [msg, setMsg] = useState({ text: "", ok: true });

  useEffect(() => { fetchUsers(); }, []);

  const fetchUsers = async () => {
    const [s, t] = await Promise.all([
      API.get("/auth/users?role=student"),
      API.get("/auth/users?role=teacher"),
    ]);
    setStudents(s.data);
    setTeachers(t.data);
  };

  const flash = (text, ok = true) => {
    setMsg({ text, ok });
    setTimeout(() => setMsg({ text: "", ok: true }), 3000);
  };

  const addStudent = async (e) => {
    e.preventDefault();
    try {
      await API.post("/auth/register", { ...studentForm, role: "student" });
      flash(`✅ Student added — password: ${studentForm.name.split(" ")[0].toLowerCase()}123`);
      setStudentForm(initStudent);
      fetchUsers();
    } catch (err) {
      flash("❌ " + (err.response?.data?.detail || "Error"), false);
    }
  };

  const addTeacher = async (e) => {
    e.preventDefault();
    try {
      await API.post("/auth/register", { ...teacherForm, role: "teacher" });
      flash(`✅ Teacher added — password: ${teacherForm.name.split(" ")[0].toLowerCase()}123`);
      setTeacherForm(initTeacher);
      fetchUsers();
    } catch (err) {
      flash("❌ " + (err.response?.data?.detail || "Error"), false);
    }
  };

  const deleteUser = async (id) => {
    if (!window.confirm("Delete this user?")) return;
    await API.delete(`/auth/users/${id}`);
    fetchUsers();
  };

  const logout = () => { localStorage.clear(); window.location.href = "/"; };

  return (
    <div style={s.page}>
      {/* Header */}
      <div style={s.header}>
        <div style={s.headerLeft}>
          <span style={s.headerIcon}>🛡️</span>
          <div>
            <div style={s.headerTitle}>Admin Dashboard</div>
            <div style={s.headerSub}>Manage teachers and students</div>
          </div>
        </div>
        <button onClick={logout} style={s.logoutBtn}>Sign Out</button>
      </div>

      {/* Stats */}
      <div style={s.statsRow}>
        <div style={s.statCard}>
          <div style={s.statNum}>{teachers.length}</div>
          <div style={s.statLabel}>Teachers</div>
        </div>
        <div style={s.statCard}>
          <div style={s.statNum}>{students.length}</div>
          <div style={s.statLabel}>Students</div>
        </div>
      </div>

      {/* Tabs */}
      <div style={s.tabs}>
        {[["students", "👨‍🎓 Students"], ["teachers", "👨‍🏫 Teachers"]].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            style={{ ...s.tab, ...(tab === key ? s.activeTab : {}) }}>{label}</button>
        ))}
      </div>

      {msg.text && <div style={{ ...s.flash, background: msg.ok ? "#f0fdf4" : "#fef2f2", color: msg.ok ? "#16a34a" : "#dc2626" }}>{msg.text}</div>}

      <div style={s.grid}>
        {/* ── STUDENT TAB ── */}
        {tab === "students" && <>
          <div style={s.card}>
            <h3 style={s.cardTitle}>Add Student</h3>
            <form onSubmit={addStudent}>
              <Field label="Full Name" value={studentForm.name} onChange={(v) => setStudentForm({ ...studentForm, name: v })} placeholder="e.g. Advait Sharma" />
              <Field label="Email" type="email" value={studentForm.email} onChange={(v) => setStudentForm({ ...studentForm, email: v })} placeholder="student@college.edu" />
              <Field label="Roll Number" value={studentForm.roll_number} onChange={(v) => setStudentForm({ ...studentForm, roll_number: v })} placeholder="e.g. 2023CS001" />
              <div style={{ marginBottom: 16 }}>
                <label style={s.label}>Class</label>
                <select style={s.input} value={studentForm.class_name}
                  onChange={(e) => setStudentForm({ ...studentForm, class_name: e.target.value })}>
                  {CLASSES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <p style={s.hint}>🔑 Default password: <strong>{studentForm.name ? studentForm.name.split(" ")[0].toLowerCase() + "123" : "firstname123"}</strong></p>
              <button style={s.btn} type="submit">Add Student</button>
            </form>
          </div>

          <div style={s.card}>
            <h3 style={s.cardTitle}>Students ({students.length})</h3>
            {students.length === 0 && <p style={s.empty}>No students added yet.</p>}
            {students.map((u) => (
              <div key={u.id} style={s.listItem}>
                <div style={s.avatar}>{u.name[0].toUpperCase()}</div>
                <div style={{ flex: 1 }}>
                  <div style={s.userName}>{u.name}</div>
                  <div style={s.userMeta}>{u.roll_number} • {u.class_name} • {u.email}</div>
                </div>
                <button onClick={() => deleteUser(u.id)} style={s.deleteBtn}>✕</button>
              </div>
            ))}
          </div>
        </>}

        {/* ── TEACHER TAB ── */}
        {tab === "teachers" && <>
          <div style={s.card}>
            <h3 style={s.cardTitle}>Add Teacher</h3>
            <form onSubmit={addTeacher}>
              <Field label="Full Name" value={teacherForm.name} onChange={(v) => setTeacherForm({ ...teacherForm, name: v })} placeholder="e.g. Prof. Ramesh" />
              <Field label="Email" type="email" value={teacherForm.email} onChange={(v) => setTeacherForm({ ...teacherForm, email: v })} placeholder="teacher@college.edu" />
              <Field label="Subject" value={teacherForm.subject} onChange={(v) => setTeacherForm({ ...teacherForm, subject: v })} placeholder="e.g. Data Structures" />
              <Field label="Employee ID" value={teacherForm.employee_id} onChange={(v) => setTeacherForm({ ...teacherForm, employee_id: v })} placeholder="e.g. EMP001" />
              <p style={s.hint}>🔑 Default password: <strong>{teacherForm.name ? teacherForm.name.split(" ")[0].toLowerCase() + "123" : "firstname123"}</strong></p>
              <button style={s.btn} type="submit">Add Teacher</button>
            </form>
          </div>

          <div style={s.card}>
            <h3 style={s.cardTitle}>Teachers ({teachers.length})</h3>
            {teachers.length === 0 && <p style={s.empty}>No teachers added yet.</p>}
            {teachers.map((u) => (
              <div key={u.id} style={s.listItem}>
                <div style={{ ...s.avatar, background: "#dbeafe", color: "#1d4ed8" }}>{u.name[0].toUpperCase()}</div>
                <div style={{ flex: 1 }}>
                  <div style={s.userName}>{u.name}</div>
                  <div style={s.userMeta}>{u.subject} • {u.employee_id} • {u.email}</div>
                </div>
                <button onClick={() => deleteUser(u.id)} style={s.deleteBtn}>✕</button>
              </div>
            ))}
          </div>
        </>}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type = "text" }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#475569", marginBottom: 6 }}>{label}</label>
      <input style={{ width: "100%", padding: "10px 12px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 14, boxSizing: "border-box" }}
        type={type} placeholder={placeholder} required value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

const s = {
  page: { minHeight: "100vh", background: "#f1f5f9", fontFamily: "sans-serif" },
  header: { background: "#fff", padding: "16px 32px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e2e8f0" },
  headerLeft: { display: "flex", alignItems: "center", gap: 12 },
  headerIcon: { fontSize: 28 },
  headerTitle: { fontWeight: 700, fontSize: 18, color: "#1e293b" },
  headerSub: { fontSize: 13, color: "#94a3b8" },
  logoutBtn: { padding: "8px 18px", background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca", borderRadius: 8, cursor: "pointer", fontWeight: 600 },
  statsRow: { display: "flex", gap: 16, padding: "24px 32px 0" },
  statCard: { background: "#fff", padding: "16px 28px", borderRadius: 12, boxShadow: "0 1px 4px rgba(0,0,0,0.06)", textAlign: "center" },
  statNum: { fontSize: 32, fontWeight: 700, color: "#4f46e5" },
  statLabel: { fontSize: 13, color: "#94a3b8", marginTop: 2 },
  tabs: { display: "flex", gap: 8, padding: "20px 32px 0" },
  tab: { padding: "9px 22px", border: "1px solid #e2e8f0", borderRadius: 8, cursor: "pointer", background: "#fff", fontWeight: 500, fontSize: 14 },
  activeTab: { background: "#4f46e5", color: "#fff", border: "1px solid #4f46e5" },
  flash: { margin: "16px 32px 0", padding: "12px 16px", borderRadius: 8, fontWeight: 500, fontSize: 14 },
  grid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, padding: 32 },
  card: { background: "#fff", padding: 24, borderRadius: 12, boxShadow: "0 1px 4px rgba(0,0,0,0.06)" },
  cardTitle: { margin: "0 0 20px", fontSize: 16, fontWeight: 700, color: "#1e293b" },
  label: { display: "block", fontSize: 13, fontWeight: 600, color: "#475569", marginBottom: 6 },
  input: { width: "100%", padding: "10px 12px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 14, boxSizing: "border-box" },
  btn: { width: "100%", padding: 11, background: "#4f46e5", color: "#fff", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer" },
  hint: { fontSize: 12, color: "#64748b", marginBottom: 14, background: "#f8fafc", padding: "8px 10px", borderRadius: 6 },
  listItem: { display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: "1px solid #f1f5f9" },
  avatar: { width: 38, height: 38, borderRadius: "50%", background: "#ede9fe", color: "#6d28d9", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 16, flexShrink: 0 },
  userName: { fontWeight: 600, fontSize: 14, color: "#1e293b" },
  userMeta: { fontSize: 12, color: "#94a3b8", marginTop: 2 },
  deleteBtn: { background: "#fef2f2", border: "none", borderRadius: 6, padding: "5px 10px", cursor: "pointer", color: "#dc2626", fontWeight: 600 },
  empty: { color: "#94a3b8", fontSize: 14, textAlign: "center", padding: "20px 0" },
};
