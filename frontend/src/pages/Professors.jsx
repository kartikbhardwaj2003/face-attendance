// src/pages/Professors.jsx
import React, { useEffect, useMemo, useState } from "react";
import "../style.css";

/*
  Professors page (enhanced)
  - Create / Edit / Delete professor
  - Mandatory: department
  - Optional: courses (list), classPolicy (file)
  - Search by name/email
  - Filter by department (dropdown)
  - Sort A->Z / Z->A by name and by department
  - Assign courses modal (multi-select)
  - Download professor report (text)
  - Persisted to localStorage (key: face_attendance_professors_v1)
*/

const STORAGE_KEY = "face_attendance_professors_v1";
const COURSES_KEY = "face_attendance_courses_v1";

function loadFromStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function saveToStorage(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
}

function defaultProfessors() {
  return [
    {
      id: Date.now() + 1,
      name: "Vishal Bhardwaj",
      email: "vishal@example.com",
      photo:
        "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=600&q=60",
      department: "Computer Science",
      courses: [],
      classPolicy: null, // { name, url }
    },
  ];
}

export default function Professors() {
  const [professors, setProfessors] = useState(() =>
    loadFromStorage(STORAGE_KEY, defaultProfessors())
  );

  // courses array (optional) - read from storage if your Courses page writes this
  const [courses] = useState(() => loadFromStorage(COURSES_KEY, []));

  // create form
  const [form, setForm] = useState({
    name: "",
    email: "",
    department: "",
    file: null,
    classPolicy: null,
  });

  // UI & state
  const [query, setQuery] = useState("");
  const [deptFilter, setDeptFilter] = useState("All");
  const [sortBy, setSortBy] = useState({ field: "name", dir: "none" }); // field: name|department ; dir: none|asc|desc
  const [editing, setEditing] = useState(null);
  const [assigning, setAssigning] = useState(null); // { prof, coursesSelected: [] }

  useEffect(() => saveToStorage(STORAGE_KEY, professors), [professors]);

  // handle form changes
  function handleFormChange(e) {
    const { name, value, files } = e.target;
    setForm((f) => ({ ...f, [name]: files ? files[0] : value }));
  }

  function resetForm() {
    setForm({ name: "", email: "", department: "", file: null, classPolicy: null });
    const photoEl = document.querySelector('input[name="photo"]');
    if (photoEl) photoEl.value = "";
    const policyEl = document.querySelector('input[name="classPolicy"]');
    if (policyEl) policyEl.value = "";
  }

  function validateForm() {
    if (!form.name.trim()) return "Name is required";
    if (!form.email.trim()) return "Email is required";
    if (!form.department.trim()) return "Department is required";
    return null;
  }

  function createProfessor(e) {
    e.preventDefault();
    const err = validateForm();
    if (err) {
      alert(err);
      return;
    }

    const newProf = {
      id: Date.now(),
      name: form.name.trim(),
      email: form.email.trim(),
      photo: form.file ? URL.createObjectURL(form.file) : "",
      department: form.department.trim(),
      courses: [],
      classPolicy: form.classPolicy
        ? { name: form.classPolicy.name, url: URL.createObjectURL(form.classPolicy) }
        : null,
    };

    setProfessors((p) => [newProf, ...p]);
    resetForm();
  }

  // editing
  function openEdit(p) {
    setEditing({ ...p });
  }
  function applyEdit() {
    setProfessors((arr) => arr.map((x) => (x.id === editing.id ? editing : x)));
    setEditing(null);
  }

  function deleteProfessor(id) {
    if (!window.confirm("Delete this professor?")) return;
    setProfessors((arr) => arr.filter((p) => p.id !== id));
  }

  function downloadReport(prof) {
    const txt = [
      "Professor Report",
      "----------------",
      `Name: ${prof.name}`,
      `Email: ${prof.email}`,
      `Department: ${prof.department || "—"}`,
      `Courses: ${prof.courses && prof.courses.length ? prof.courses.join(", ") : "—"}`,
      `Class policy file: ${prof.classPolicy ? prof.classPolicy.name : "—"}`,
    ].join("\n");
    const blob = new Blob([txt], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${prof.name.replace(/\s+/g, "_")}_prof_report.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // assign courses
  function openAssign(prof) {
    setAssigning({ prof, coursesSelected: prof.courses ? [...prof.courses] : [] });
  }
  function toggleCourseInAssign(code) {
    setAssigning((s) => {
      if (!s) return s;
      const has = s.coursesSelected.includes(code);
      return { ...s, coursesSelected: has ? s.coursesSelected.filter((c) => c !== code) : [...s.coursesSelected, code] };
    });
  }
  function saveAssignment() {
    if (!assigning) return;
    setProfessors((arr) =>
      arr.map((p) => (p.id === assigning.prof.id ? { ...p, courses: assigning.coursesSelected } : p))
    );
    setAssigning(null);
  }

  // derive list of departments available (from professors)
  const departments = useMemo(() => {
    const set = new Set();
    professors.forEach((p) => {
      if (p.department) set.add(p.department);
    });
    return ["All", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [professors]);

  // filtering + sorting
  const filteredSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = professors.filter((p) => {
      const matchesQuery =
        !q ||
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.email && p.email.toLowerCase().includes(q)) ||
        (p.department && p.department.toLowerCase().includes(q));
      const matchesDept = deptFilter === "All" || p.department === deptFilter;
      return matchesQuery && matchesDept;
    });

    if (sortBy.field === "name" && sortBy.dir !== "none") {
      out = out.slice().sort((a, b) =>
        sortBy.dir === "asc" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)
      );
    } else if (sortBy.field === "department" && sortBy.dir !== "none") {
      out = out.slice().sort((a, b) =>
        sortBy.dir === "asc"
          ? (a.department || "").localeCompare(b.department || "")
          : (b.department || "").localeCompare(a.department || "")
      );
    }
    return out;
  }, [professors, query, deptFilter, sortBy]);

  // remove uploaded class policy file for a professor
  function removeClassPolicy(profId) {
    setProfessors((arr) => arr.map((p) => (p.id === profId ? { ...p, classPolicy: null } : p)));
  }

  return (
    <div className="professors-page">
      <h1 className="page-title">Professors</h1>

      {/* Create block */}
      <div className="card" style={{ padding: 18, marginBottom: 16 }}>
        <h3 style={{ marginTop: 0 }}>Create Professor</h3>

        <form
          onSubmit={createProfessor}
          style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}
        >
          <input
            name="name"
            value={form.name}
            onChange={handleFormChange}
            placeholder="Professor name"
            style={{ padding: 8, borderRadius: 8, minWidth: 220 }}
          />
          <input
            name="email"
            value={form.email}
            onChange={handleFormChange}
            placeholder="Email"
            style={{ padding: 8, borderRadius: 8, minWidth: 220 }}
          />
          <input
            name="department"
            value={form.department}
            onChange={handleFormChange}
            placeholder="Department (mandatory)"
            style={{ padding: 8, borderRadius: 8, minWidth: 220 }}
          />
          <input name="photo" type="file" accept="image/*" onChange={handleFormChange} />
          <input name="classPolicy" type="file" accept=".pdf,.doc,.docx,.txt" onChange={handleFormChange} />
          <button className="btn-small" type="submit">Add</button>
        </form>
        <p style={{ marginTop: 8, color: "#6b7280", fontSize: 13 }}>
          Department is mandatory. Courses and class policy are optional.
        </p>
      </div>

      {/* Controls: search filter + dept + sort */}
      <div style={{ display: "flex", gap: 12, marginBottom: 12, alignItems: "center", flexWrap: "wrap" }}>
        <input
          placeholder="Search by name / email / department..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ padding: 8, borderRadius: 8, minWidth: 320, border: "1px solid #e6eef8" }}
        />

        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          style={{ padding: 8, borderRadius: 8, border: "1px solid #e6eef8" }}
        >
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <div style={{ display: "flex", gap: 6 }}>
          <button
            className={`btn-small ${sortBy.field === "name" && sortBy.dir === "asc" ? "active" : ""}`}
            onClick={() => setSortBy((s) => ({ field: "name", dir: s.field === "name" && s.dir === "asc" ? "none" : "asc" }))}
          >
            Name A→Z
          </button>
          <button
            className={`btn-small ${sortBy.field === "name" && sortBy.dir === "desc" ? "active" : ""}`}
            onClick={() => setSortBy((s) => ({ field: "name", dir: s.field === "name" && s.dir === "desc" ? "none" : "desc" }))}
          >
            Name Z→A
          </button>
        </div>

        <div style={{ display: "flex", gap: 6 }}>
          <button
            className={`btn-small ${sortBy.field === "department" && sortBy.dir === "asc" ? "active" : ""}`}
            onClick={() => setSortBy((s) => ({ field: "department", dir: s.field === "department" && s.dir === "asc" ? "none" : "asc" }))}
          >
            Dept A→Z
          </button>
          <button
            className={`btn-small ${sortBy.field === "department" && sortBy.dir === "desc" ? "active" : ""}`}
            onClick={() => setSortBy((s) => ({ field: "department", dir: s.field === "department" && s.dir === "desc" ? "none" : "desc" }))}
          >
            Dept Z→A
          </button>
        </div>
      </div>

      {/* Professors table */}
      <div className="card old-students-panel">
        <h2 className="section-title">Professors</h2>

        {filteredSorted.length === 0 ? (
          <div className="muted">No professors yet.</div>
        ) : (
          <div className="table-wrap">
            <table className="students-table">
              <thead>
                <tr>
                  <th>Photo</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Department</th>
                  <th>Courses</th>
                  <th>Class Policy</th>
                  <th>Actions</th>
                  <th>Report</th>
                </tr>
              </thead>
              <tbody>
                {filteredSorted.map((p) => (
                  <tr key={p.id}>
                    <td style={{ textAlign: "center" }}>
                      {p.photo ? (
                        <img src={p.photo} alt={p.name} style={{ width: 46, height: 46, borderRadius: 999, objectFit: "cover", border: "2px solid #3b82f6" }} />
                      ) : (
                        <div style={{ width: 46, height: 46, borderRadius: 999, background: "#eef2ff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>{(p.name || "X").slice(0,1)}</div>
                      )}
                    </td>

                    <td style={{ textAlign: "center" }}>{p.name}</td>
                    <td style={{ textAlign: "center" }}>{p.email || "—"}</td>
                    <td style={{ textAlign: "center" }}>{p.department || "—"}</td>
                    <td style={{ textAlign: "center" }}>
                      {p.courses && p.courses.length ? (
                        p.courses.map((c) => (
                          <span key={c} className="chip" style={{ marginRight: 6, background: "#eef2ff", color: "#1e3a8a" }}>
                            {c}
                          </span>
                        ))
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      {p.classPolicy ? (
                        <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "center" }}>
                          <a href={p.classPolicy.url} target="_blank" rel="noreferrer" className="btn-small outline" style={{ padding: "6px 8px" }}>
                            View
                          </a>
                          <button className="btn-small danger" onClick={() => removeClassPolicy(p.id)}>Remove</button>
                        </div>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>

                    <td style={{ textAlign: "center" }}>
                      <button className="btn-small" onClick={() => openEdit(p)}>Edit</button>
                      <button className="btn-small danger" onClick={() => deleteProfessor(p.id)} style={{ marginLeft: 8 }}>Delete</button>
                      <button className="btn-small" onClick={() => openAssign(p)} style={{ marginLeft: 8 }}>Assign</button>
                    </td>

                    <td style={{ textAlign: "center" }}>
                      <button className="btn-small" onClick={() => downloadReport(p)}>⬇ Download</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit modal */}
      {editing && (
        <div className="modal-backdrop">
          <div className="modal card">
            <h3>Edit Professor</h3>
            <div className="modal-grid">
              <label>Name</label>
              <input value={editing.name} onChange={(e) => setEditing((s) => ({ ...s, name: e.target.value }))} />
              <label>Email</label>
              <input value={editing.email} onChange={(e) => setEditing((s) => ({ ...s, email: e.target.value }))} />
              <label>Department</label>
              <input value={editing.department} onChange={(e) => setEditing((s) => ({ ...s, department: e.target.value }))} />
              <label>Attaching class policy (optional)</label>
              <input type="file" onChange={(e) => {
                const file = e.target.files && e.target.files[0];
                if (file) {
                  setEditing((s) => ({ ...s, classPolicy: { name: file.name, url: URL.createObjectURL(file) } }));
                }
              }} />
            </div>
            <div style={{ marginTop: 12, textAlign: "right" }}>
              <button className="btn-small outline" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn-small" style={{ marginLeft: 8 }} onClick={applyEdit}>Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Assign courses modal */}
      {assigning && (
        <div className="modal-backdrop">
          <div className="modal card" style={{ width: 520 }}>
            <h3>Assign Courses — {assigning.prof.name}</h3>

            <div style={{ marginTop: 8 }}>
              {courses.length === 0 ? (
                <div className="muted">No courses in the system. Add courses on the Courses page.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {courses.map((c, idx) => {
                    // course can be string or object; normalize
                    const code = typeof c === "string" ? c : c.code || c.title || String(idx);
                    const label = typeof c === "string" ? c : c.title || c.code || code;
                    const checked = assigning.coursesSelected.includes(code);
                    return (
                      <label key={code} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <input type="checkbox" checked={checked} onChange={() => toggleCourseInAssign(code)} />
                        <span>{label}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div style={{ marginTop: 12, textAlign: "right" }}>
              <button className="btn-small outline" onClick={() => setAssigning(null)}>Cancel</button>
              <button className="btn-small" style={{ marginLeft: 8 }} onClick={saveAssignment}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
