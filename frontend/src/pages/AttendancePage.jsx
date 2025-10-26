import React, { useEffect, useMemo, useState } from "react";
import "../style.css";

/*
  Attendance page (localStorage demo)
  - Quick mark (by Roll or internal id) + optional Course
  - KPI cards (today present, total records, unique students, active courses)
  - Course-wise filter + date range + search + sort inside a single Filter button
  - Recent list with colorful chips, inline remove, and CSV export
  - "Start recognition" button placeholder (since you moved it here)
*/

const STUDENTS_KEY = "face_attendance_students_v1";
const COURSES_KEY = "face_attendance_courses_v1";
const ATT_KEY = "face_attendance_records_v1";

// helpers
const todayIso = () => new Date().toISOString().slice(0, 10); // YYYY-MM-DD

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function save(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
}
function toDateOnly(ts) {
  return new Date(ts).toISOString().slice(0, 10);
}
function download(filename, text) {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AttendancePage() {
  // master data
  const [students] = useState(() => load(STUDENTS_KEY, []));
  const [courses] = useState(() => load(COURSES_KEY, []));

  // attendance records
  const [records, setRecords] = useState(() => load(ATT_KEY, []));
  useEffect(() => save(ATT_KEY, records), [records]);

  // quick mark
  const [courseId, setCourseId] = useState("");
  const [who, setWho] = useState(""); // student id or roll

  // filters (inside Filter panel)
  const [filterOpen, setFilterOpen] = useState(false);
  const [q, setQ] = useState("");
  const [fCourse, setFCourse] = useState("All");
  const [from, setFrom] = useState(todayIso());
  const [to, setTo] = useState(todayIso());
  const [sort, setSort] = useState("newest"); // newest | oldest

  // derived metrics
  const kpi = useMemo(() => {
    const today = todayIso();
    const todayRecs = records.filter((r) => toDateOnly(r.ts) === today);
    const uniqStudents = new Set(records.map((r) => r.studentId)).size;
    const activeCourses = new Set(records.map((r) => String(r.courseId || ""))).size;
    return {
      today: todayRecs.length,
      total: records.length,
      unique: uniqStudents,
      courses: activeCourses,
    };
  }, [records]);

  function findStudent(idOrRoll) {
    const key = idOrRoll.trim().toLowerCase();
    if (!key) return null;
    return (
      students.find((s) => String(s.id) === key) ||
      students.find((s) => (s.roll || "").toLowerCase() === key)
    );
  }

  function markPresent(e) {
    e.preventDefault();
    const st = findStudent(who);
    if (!st) {
      alert("⚠️ Student not found. Enter Roll (recommended) or internal id.");
      return;
    }
    const rec = {
      id: Date.now(),
      ts: new Date().toISOString(),
      studentId: st.id,
      name: st.name || "Unknown",
      roll: st.roll || "",
      courseId: courseId || "",
      status: "Present",
    };
    setRecords((list) => [rec, ...list]);
    setWho("");
  }

  function clearToday() {
    const t = todayIso();
    if (!window.confirm("Clear all attendance marked today?")) return;
    setRecords((list) => list.filter((r) => toDateOnly(r.ts) !== t));
  }

  function removeRecord(id) {
    setRecords((list) => list.filter((r) => r.id !== id));
  }

  function courseName(id) {
    return courses.find((c) => String(c.id) === String(id))?.name || "—";
  }

  // filtered view
  const view = useMemo(() => {
    const fFrom = from || "0000-01-01";
    const fTo = to || "9999-12-31";
    let out = records.filter((r) => {
      const d = toDateOnly(r.ts);
      const inRange = d >= fFrom && d <= fTo;
      const matchesCourse = fCourse === "All" || String(r.courseId || "") === String(fCourse);
      const qq = q.trim().toLowerCase();
      const matchesQuery =
        !qq ||
        (r.name || "").toLowerCase().includes(qq) ||
        (r.roll || "").toLowerCase().includes(qq) ||
        courseName(r.courseId).toLowerCase().includes(qq);
      return inRange && matchesCourse && matchesQuery;
    });

    out = out.sort((a, b) =>
      sort === "newest" ? b.id - a.id : a.id - b.id
    );
    return out;
  }, [records, q, fCourse, from, to, sort, courses]);

  function exportCSV() {
    const header = ["Time", "Name", "Roll", "Course", "Status"].join(",");
    const rows = view.map((r) =>
      [
        new Date(r.ts).toLocaleString(),
        `"${(r.name || "").replace(/"/g, '""')}"`,
        `"${r.roll || ""}"`,
        `"${courseName(r.courseId)}"`,
        r.status,
      ].join(",")
    );
    download(`attendance_${from}_to_${to}.csv`, [header, ...rows].join("\n"));
  }

  return (
    <div className="att-page">
      <h1 className="page-title">Attendance</h1>

      {/* KPI row */}
      <div className="kpi-row">
        <div className="card kpi kpi-purple">
          <div className="kpi-label">Present today</div>
          <div className="kpi-value">{kpi.today}</div>
          <div className="kpi-sub">Auto-updates as you mark</div>
        </div>
        <div className="card kpi kpi-cyan">
          <div className="kpi-label">Total records</div>
          <div className="kpi-value">{kpi.total}</div>
          <div className="kpi-sub">All time</div>
        </div>
        <div className="card kpi kpi-amber">
          <div className="kpi-label">Unique students</div>
          <div className="kpi-value">{kpi.unique}</div>
          <div className="kpi-sub">Covered so far</div>
        </div>
        <div className="card kpi kpi-rose">
          <div className="kpi-label">Courses seen</div>
          <div className="kpi-value">{kpi.courses}</div>
          <div className="kpi-sub">Across records</div>
        </div>
      </div>

      {/* Quick mark panel */}
      <div className="att-quick card">
        <div className="att-quick-head">
          <h2>Quick Mark Attendance</h2>
          <div className="right">
            <button
              className="btn-dark"
              onClick={() => alert("Recognition would start here in real app")}
              title="Start camera-based recognition"
            >
              Start recognition
            </button>
          </div>
        </div>

        <form className="quick-grid" onSubmit={markPresent}>
          <select
            className="select"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
          >
            <option value="">Select Course (optional)</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <input
            className="input"
            placeholder="Roll or student id…"
            value={who}
            onChange={(e) => setWho(e.target.value)}
          />

          <button type="submit" className="btn-primary">
            Mark Present
          </button>
          <button type="button" className="btn-outline" onClick={clearToday}>
            Clear today
          </button>
        </form>
      </div>

      {/* Filters & actions */}
      <div className="att-controls">
        <button className="filter-trigger" onClick={() => setFilterOpen((s) => !s)}>
          Filter
        </button>

        <div className="spacer" />

        <button className="btn-outline" onClick={exportCSV}>
          Export CSV
        </button>
      </div>

      {filterOpen && (
        <div className="filter-panel">
          <div className="filter-grid">
            <input
              className="input"
              placeholder="Search name / roll / course…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />

            <select
              className="select"
              value={fCourse}
              onChange={(e) => setFCourse(e.target.value)}
            >
              <option value="All">All courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="date-pair">
              <label>From</label>
              <input
                className="input"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </div>
            <div className="date-pair">
              <label>To</label>
              <input
                className="input"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </div>

            <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>

          <div className="filter-actions">
            <button
              className="btn clear"
              onClick={() => {
                setQ("");
                setFCourse("All");
                setFrom(todayIso());
                setTo(todayIso());
                setSort("newest");
              }}
            >
              Clear
            </button>
            <button className="btn apply" onClick={() => setFilterOpen(false)}>
              Apply
            </button>
          </div>
        </div>
      )}

      {/* Recent table */}
      <div className="card att-list">
        <h2 className="section-title">Today / Recent Attendance</h2>

        {view.length === 0 ? (
          <div className="muted">No records</div>
        ) : (
          <div className="table-wrap">
            <table className="students-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Name</th>
                  <th>Roll</th>
                  <th>Course</th>
                  <th>Status</th>
                  <th>Remove</th>
                </tr>
              </thead>
              <tbody>
                {view.map((r) => (
                  <tr key={r.id}>
                    <td>{new Date(r.ts).toLocaleString()}</td>
                    <td>{r.name}</td>
                    <td>{r.roll || "—"}</td>
                    <td>
                      <span className="chip course-chip">{courseName(r.courseId)}</span>
                    </td>
                    <td>
                      <span className="status-pill on">{r.status}</span>
                    </td>
                    <td>
                      <button className="btn-small danger" onClick={() => removeRecord(r.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
