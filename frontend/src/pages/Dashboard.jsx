// frontend/src/pages/Dashboard.jsx
import React, { useEffect, useMemo, useState } from "react";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

/**
 * Clean Dashboard - trimmed header & controls:
 * - No top-right Settings/Logout buttons
 * - No top subtitle
 * - No "Start recognition" in header (moved to Attendance page per request)
 * - Removed the extra right-side cards and the small "Today — Recent attendance" panel if empty*
 *
 * Keep: colorful KPI badges, large chart, recent students strip
 */

const PageShell = ({ children }) => (
  <div style={{ padding: 24, minHeight: "100vh", background: "#f5f8fb" }}>{children}</div>
);

const SimpleCard = ({ children, title, style = {} }) => (
  <div style={{
    background: "white",
    borderRadius: 12,
    padding: 16,
    boxShadow: "0 12px 28px rgba(20,30,60,0.06)",
    ...style
  }}>
    {title && <div style={{ fontWeight: 700, marginBottom: 8 }}>{title}</div>}
    {children}
  </div>
);

const StatCard = ({ label, value, hint, color = "#4f46e5" }) => {
  const grad = `linear-gradient(135deg, ${lighten(color, 0.18)}, ${color})`;
  return (
    <div style={{
      flex: "1 1 220px",
      minWidth: 210,
      background: grad,
      color: "white",
      padding: 16,
      borderRadius: 12,
      boxShadow: "0 10px 24px rgba(20,30,60,0.08)"
    }}>
      <div style={{ fontSize: 12, opacity: 0.95 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>{value}</div>
      {hint && <div style={{ marginTop: 8, opacity: 0.95, fontSize: 13 }}>{hint}</div>}
    </div>
  );
};

function lighten(hex, amt = 0.2) {
  try {
    const c = hex.replace("#", "");
    const num = parseInt(c, 16);
    const r = Math.min(255, ((num >> 16) & 0xff) + Math.round(255 * amt));
    const g = Math.min(255, ((num >> 8) & 0xff) + Math.round(255 * amt));
    const b = Math.min(255, (num & 0xff) + Math.round(255 * amt));
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  } catch (e) { return hex; }
}

function initials(name) {
  if (!name) return "U";
  return name.split(" ").map(p => p[0]).slice(0, 2).join("").toUpperCase();
}

export default function Dashboard({ api }) {
  // api param optional: if you pass an api helper object with listStudents / listAttendance, it will call those.
  const [students, setStudents] = useState([]);
  const [attendanceRows, setAttendanceRows] = useState([]);
  const [recentStudents, setRecentStudents] = useState([]);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        // call API helpers if provided; otherwise keep empty arrays gracefully
        const s = (api && typeof api.listStudents === "function") ? await api.listStudents() : [];
        const a = (api && typeof api.listAttendance === "function") ? await api.listAttendance() : [];
        if (!mounted) return;
        const studentList = Array.isArray(s) ? s : (s.data || []);
        const attendanceList = Array.isArray(a) ? a : (a.data || []);
        setStudents(studentList);
        setAttendanceRows(attendanceList);
        setRecentStudents(studentList.slice(-6).reverse());
      } catch (err) {
        console.warn("Dashboard load error:", err);
      }
    }
    load();
    return () => { mounted = false; };
  }, [api]);

  const totalStudents = students.length;
  const presentToday = useMemo(() => {
    const today = (new Date()).toISOString().slice(0, 10);
    return (attendanceRows || []).filter(r => {
      const t = r.timestamp || r.time || r.created_at;
      if (!t) return false;
      try {
        return new Date(t).toISOString().slice(0, 10) === today && String(r.status || "").toLowerCase().startsWith("present");
      } catch (e) { return false; }
    }).length;
  }, [attendanceRows]);

  const attendancePct = totalStudents ? Math.round((presentToday / totalStudents) * 100) : 0;

  // chart dataset (last 7 days)
  const chart = useMemo(() => {
    const days = 7;
    const labels = [];
    const data = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      labels.push(d.toLocaleDateString());
      const key = d.toISOString().slice(0, 10);
      const count = (attendanceRows || []).filter(r => {
        const t = r.timestamp || r.time || r.created_at;
        if (!t) return false;
        try {
          return new Date(t).toISOString().slice(0, 10) === key && String(r.status || "").toLowerCase().startsWith("present");
        } catch (e) { return false; }
      }).length;
      data.push(count);
    }
    return {
      labels,
      datasets: [
        {
          label: "Present",
          data,
          fill: true,
          backgroundColor: "rgba(34,197,94,0.08)",
          borderColor: "#22c55e",
          pointBackgroundColor: "#fff",
          tension: 0.3,
          borderWidth: 2
        }
      ]
    };
  }, [attendanceRows]);

  return (
    <PageShell>
      {/* Header: cleaned — no subtitle, no top-right buttons */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 28 }}>Face Attendance</h1>
        </div>
        {/* top-right intentionally left blank per request */}
        <div />
      </div>

      {/* KPI row (colorful badges) */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <StatCard label="Total students" value={totalStudents} hint="All registered students" color="#6366f1" />
        <StatCard label="Present today" value={presentToday} hint="Attendees today" color="#06b6d4" />
        <StatCard label="Attendance %" value={`${attendancePct}%`} hint="Present / total" color={attendancePct >= 75 ? "#10b981" : attendancePct >= 40 ? "#f59e0b" : "#ef4444"} />
      </div>

      {/* Main content */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 16 }}>
        <SimpleCard title="Attendance — last 7 days">
          <div style={{ height: 340 }}>
            <Line data={chart} options={{
              responsive: true,                          
              maintainAspectRatio: false,
              plugins: {
                legend: { display: false },
                tooltip: { mode: "index", intersect: false }
              },
              scales: {
                x: { grid: { display: false } },
                y: { beginAtZero: true, ticks: { precision: 0 } }
              }
            }} />
          </div>
        </SimpleCard>

        <SimpleCard title="Recent Students">
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {recentStudents.length === 0 ? <div style={{ color: "#6b7280" }}>No recent students</div> :
              recentStudents.map(s => (
                <div key={s.id || s._id || Math.random()} style={{
                  display: "flex",
                  gap: 10,
                  alignItems: "center",
                  padding: "10px 14px",
                  background: "#fff",
                  borderRadius: 12,
                  boxShadow: "0 8px 18px rgba(12,20,40,0.04)"
                }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: 8, background: "#eef2ff", display: "flex", alignItems: "center", justifyContent: "center",
                    fontWeight: 800, color: "#1e3a8a", fontSize: 14
                  }}>
                    {initials(s.name || s.fullname || s.display || "U")}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700 }}>{s.name || s.fullname || s.display || "Unknown"}</div>
                    <div style={{ fontSize: 12, color: "#6b7280" }}>{s.roll || s.roll_no || "—"}</div>
                  </div>
                </div>
              ))
            }
          </div>
        </SimpleCard>

        {/* Compact "today recent attendance" only if data exists; else minimal message */}
        <SimpleCard title="Today — Recent attendance">
          {attendanceRows && attendanceRows.length > 0 ? (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead style={{ color: "#6b7280" }}>
                <tr>
                  <th style={{ textAlign: "left", padding: 10 }}>Student</th>
                  <th style={{ textAlign: "left", padding: 10 }}>Course</th>
                  <th style={{ textAlign: "left", padding: 10 }}>When</th>
                </tr>
              </thead>
              <tbody>
                {attendanceRows.slice(-6).reverse().map((r, i) => (
                  <tr key={i} style={{ borderTop: "1px solid #f1f6fb" }}>
                    <td style={{ padding: 10 }}>{r.student_name || r.student_id || "Unknown"}</td>
                    <td style={{ padding: 10 }}>{r.course_name || r.course || "—"}</td>
                    <td style={{ padding: 10, color: "#6b7280" }}>{r.timestamp ? new Date(r.timestamp).toLocaleString() : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <div style={{ color: "#6b7280", padding: 6 }}>No attendance records yet</div>}
        </SimpleCard>
      </div>

      <div style={{ marginTop: 18, color: "#9aa4b2", fontSize: 13 }}>
       
      </div>
    </PageShell>
  );
}
