// src/pages/Students.jsx
import React, { useEffect, useMemo, useState } from "react";
import "../style.css";

const STORAGE_KEY = "face_attendance_students_v1";
const THRESHOLDS_KEY = "face_attendance_thresholds_v1";

/* utilities */
function loadFromStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function saveToStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function defaultStudents() {
  return [
    {
      id: Date.now() + 1,
      name: "Kartik Bhardwaj",
      roll: "MS23227",
      photo:
        "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=600&q=60",
      attended: 0,
      totalClasses: 0,
    },
  ];
}

export default function Students() {
  const [students, setStudents] = useState(() =>
    loadFromStorage(STORAGE_KEY, defaultStudents())
  );
  const [thresholds, setThresholds] = useState(() =>
    loadFromStorage(THRESHOLDS_KEY, [
      { id: 1, minPercent: 90, marks: 10 },
      { id: 2, minPercent: 80, marks: 8 },
      { id: 3, minPercent: 60, marks: 6 },
    ])
  );

  const [form, setForm] = useState({ name: "", roll: "", file: null });
  const [query, setQuery] = useState("");
  const [sortDir, setSortDir] = useState("none");
  const [editing, setEditing] = useState(null);
  const [showThresholds, setShowThresholds] = useState(false);
  const [thresholdEdit, setThresholdEdit] = useState(null);
  const [filterOpen, setFilterOpen] = useState(false);

  useEffect(() => saveToStorage(STORAGE_KEY, students), [students]);
  useEffect(() => saveToStorage(THRESHOLDS_KEY, thresholds), [thresholds]);

  function handleFormChange(e) {
    const { name, value, files } = e.target;
    setForm((f) => ({ ...f, [name]: files ? files[0] : value }));
  }

  function validateForm() {
    if (!form.name.trim()) return "Name is required";
    if (!form.roll.trim()) return "Roll number is required";
    if (!form.file) return "Photo is required";
    return null;
  }

  function handleRegister(e) {
    e.preventDefault();
    const err = validateForm();
    if (err) {
      alert("⚠️ " + err);
      return;
    }
    const newStudent = {
      id: Date.now(),
      name: form.name.trim(),
      roll: form.roll.trim(),
      photo: URL.createObjectURL(form.file),
      attended: 0,
      totalClasses: 0,
    };
    setStudents((s) => [...s, newStudent]);
    setForm({ name: "", roll: "", file: null });
    document.querySelector('input[name="file"]').value = "";
  }

  function openEdit(s) {
    setEditing({ ...s });
  }
  function applyEdit() {
    setStudents((list) =>
      list.map((s) => (s.id === editing.id ? { ...s, ...editing } : s))
    );
    setEditing(null);
  }

  function deleteStudent(id) {
    if (!window.confirm("Delete this student permanently?")) return;
    setStudents((s) => s.filter((x) => x.id !== id));
  }

  function downloadReport(student) {
    const percent = student.totalClasses
      ? ((student.attended / student.totalClasses) * 100).toFixed(2)
      : "0.00";
    const txt = [
      "Student Attendance Report",
      "-------------------------",
      `Name: ${student.name}`,
      `Roll: ${student.roll}`,
      `Attended: ${student.attended}`,
      `Total classes: ${student.totalClasses}`,
      `Attendance %: ${percent}%`,
    ].join("\n");

    const blob = new Blob([txt], { type: "text/plain" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${student.roll || "student"}_report.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function markPresent(id) {
    setStudents((arr) =>
      arr.map((s) =>
        s.id === id
          ? { ...s, attended: s.attended + 1, totalClasses: s.totalClasses + 1 }
          : s
      )
    );
  }

  const filteredSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = students.filter(
      (s) =>
        !q ||
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.roll && s.roll.toLowerCase().includes(q))
    );

    if (sortDir === "asc") {
      out = out.slice().sort((a, b) => {
        const ap = a.totalClasses ? a.attended / a.totalClasses : 0;
        const bp = b.totalClasses ? b.attended / b.totalClasses : 0;
        return ap - bp;
      });
    } else if (sortDir === "desc") {
      out = out.slice().sort((a, b) => {
        const ap = a.totalClasses ? a.attended / a.totalClasses : 0;
        const bp = b.totalClasses ? b.attended / b.totalClasses : 0;
        return bp - ap;
      });
    }
    return out;
  }, [students, query, sortDir]);

  function addThreshold() {
    setThresholdEdit({ id: Date.now(), minPercent: 50, marks: 5 });
  }
  function saveThreshold(obj) {
    setThresholds((t) => {
      const idx = t.findIndex((x) => x.id === obj.id);
      if (idx === -1) return [...t, obj].sort((a, b) => b.minPercent - a.minPercent);
      const copy = t.slice();
      copy[idx] = obj;
      return copy.sort((a, b) => b.minPercent - a.minPercent);
    });
    setThresholdEdit(null);
  }
  function removeThreshold(id) {
    if (!window.confirm("Remove threshold?")) return;
    setThresholds((t) => t.filter((x) => x.id !== id));
  }

  function attendancePercent(s) {
    return s.totalClasses ? ((s.attended / s.totalClasses) * 100).toFixed(2) : "0.00";
  }

  return (
    <div className="student-page">
      <h1 className="page-title">Student Management</h1>

      {/* Register student */}
      <div className="register-panel">
        <div className="register-grid">
          <div>
            <h2 className="register-title">Register Student</h2>
            <p className="register-sub">All fields are mandatory</p>
          </div>

          <form className="register-form" onSubmit={handleRegister}>
            <div className="form-row">
              <label>Name*</label>
              <input
                type="text"
                name="name"
                placeholder="Enter student name"
                value={form.name}
                onChange={handleFormChange}
              />
            </div>
            <div className="form-row">
              <label>Roll No*</label>
              <input
                type="text"
                name="roll"
                placeholder="Enter roll number"
                value={form.roll}
                onChange={handleFormChange}
              />
            </div>
            <div className="form-row">
              <label>Upload Photo*</label>
              <input type="file" name="file" accept="image/*" onChange={handleFormChange} />
            </div>
            <div className="form-row actions-row">
              <button type="submit" className="btn-register">Register</button>
            </div>
          </form>
        </div>
      </div>

      {/* Controls row (only Filter button now) */}
      <div className="controls-row" style={{ justifyContent: "flex-end" }}>
        <div className="filter-container">
          <button
            className="btn-small outline"
            onClick={() => setFilterOpen((s) => !s)}
            aria-expanded={filterOpen}
          >
            Filter
          </button>
          {filterOpen && (
            <div className="filter-dropdown card">
              <input
                placeholder="Search by name or roll..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{ marginBottom: 10 }}
              />
              <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                <button className="btn-small" onClick={() => setSortDir("asc")}>Sort low→high</button>
                <button className="btn-small" onClick={() => setSortDir("desc")}>Sort high→low</button>
                <button className="btn-small outline" onClick={() => { setQuery(""); setSortDir("none"); }}>Clear</button>
              </div>
              <hr />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span><strong>Thresholds</strong></span>
                <button className="btn-small" onClick={() => { setShowThresholds((s) => !s); setFilterOpen(false); }}>Open</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Thresholds */}
      {showThresholds && (
        <div className="thresholds-panel card">
          <h3>Attendance → Marks thresholds</h3>
          <p className="muted">Define mapping: min attendance % → marks awarded</p>
          {thresholds.map((t) => (
            <div key={t.id} className="threshold-row">
              <div><strong>{t.minPercent}%</strong> → {t.marks} marks</div>
              <div>
                <button className="btn-small" onClick={() => setThresholdEdit({ ...t })}>Edit</button>
                <button className="btn-small danger" onClick={() => removeThreshold(t.id)}>Delete</button>
              </div>
            </div>
          ))}
          <button className="btn-small" style={{ marginTop: 10 }} onClick={addThreshold}>Add threshold</button>

          {thresholdEdit && (
            <div className="threshold-edit" style={{ marginTop: 10 }}>
              <label>Min %</label>
              <input type="number" value={thresholdEdit.minPercent}
                onChange={(e) => setThresholdEdit((s) => ({ ...s, minPercent: +e.target.value }))} />
              <label>Marks</label>
              <input type="number" value={thresholdEdit.marks}
                onChange={(e) => setThresholdEdit((s) => ({ ...s, marks: +e.target.value }))} />
              <div style={{ marginTop: 8 }}>
                <button className="btn-small" onClick={() => saveThreshold(thresholdEdit)}>Save</button>
                <button className="btn-small outline" onClick={() => setThresholdEdit(null)} style={{ marginLeft: 8 }}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Students table */}
      <div className="old-students-panel card">
        <h2 className="section-title">Registered Students</h2>
        {filteredSorted.length === 0 ? (
          <div className="muted">No students found.</div>
        ) : (
          <div className="table-wrap">
            <table className="students-table">
              <thead>
                <tr>
                  <th>Photo</th>
                  <th>Name</th>
                  <th>Roll No</th>
                  <th>Classes Attended</th>
                  <th>Attendance %</th>
                  <th>Actions</th>
                  <th>Report</th>
                </tr>
              </thead>
              <tbody>
                {filteredSorted.map((s) => (
                  <tr key={s.id}>
                    <td><img className="student-photo" src={s.photo} alt={s.name} /></td>
                    <td>{s.name}</td>
                    <td>{s.roll}</td>
                    <td>{s.attended}/{s.totalClasses}</td>
                    <td>{attendancePercent(s)}%
                      <div className="progress"><div className="progress-bar" style={{ width: `${attendancePercent(s)}%` }} /></div>
                    </td>
                    <td>
                      <button className="btn-small" onClick={() => openEdit(s)}>Edit</button>
                      <button className="btn-small danger" onClick={() => deleteStudent(s.id)}>Delete</button>
                      <button className="btn-small" onClick={() => markPresent(s.id)}>Mark +1</button>
                    </td>
                    <td className="report-col">
                      <button className="btn-small" onClick={() => downloadReport(s)}>⬇ Download</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <div className="modal-backdrop">
          <div className="modal card">
            <h3>Edit student</h3>
            <div className="modal-grid">
              <label>Name</label>
              <input value={editing.name} onChange={(e) => setEditing((s) => ({ ...s, name: e.target.value }))} />
              <label>Roll</label>
              <input value={editing.roll} onChange={(e) => setEditing((s) => ({ ...s, roll: e.target.value }))} />
              <label>Attended</label>
              <input type="number" value={editing.attended} onChange={(e) => setEditing((s) => ({ ...s, attended: +e.target.value }))} />
              <label>Total</label>
              <input type="number" value={editing.totalClasses} onChange={(e) => setEditing((s) => ({ ...s, totalClasses: +e.target.value }))} />
            </div>
            <div style={{ marginTop: 12, textAlign: "right" }}>
              <button className="btn-small outline" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn-small" style={{ marginLeft: 8 }} onClick={applyEdit}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
