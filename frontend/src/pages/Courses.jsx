import React, { useEffect, useMemo, useState } from "react";
import "../style.css";

/*
  Courses page — Student-style design
  - Create Course (name*, capacity*, professor optional)
  - Filter button: search, sort (Name A↔Z, Capacity low↔high), filter by professor
  - Table with actions: Edit / Delete / Open
  - Persists to localStorage (no backend required)
*/

const COURSES_KEY = "face_attendance_courses_v1";
const PROFS_KEY = "face_attendance_professors_v1";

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

const seeds = {
  courses: [],
  profs: [
    // if your Professors page has stored professors, this default is ignored
    { id: 1, name: "vishal bhardwaj", email: "", department: "CSE" },
  ],
};

export default function Courses() {
  const [courses, setCourses] = useState(() => load(COURSES_KEY, seeds.courses));
  const [profs, setProfs] = useState(() => load(PROFS_KEY, seeds.profs));

  // create/edit
  const [form, setForm] = useState({ name: "", capacity: "", professorId: "" });
  const [editing, setEditing] = useState(null);

  // filters
  const [filterOpen, setFilterOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("none"); // name-asc | name-desc | cap-asc | cap-desc
  const [profFilter, setProfFilter] = useState("All");

  // persist
  useEffect(() => save(COURSES_KEY, courses), [courses]);
  // also refresh profs list, in case Professors page was used
  useEffect(() => setProfs(load(PROFS_KEY, seeds.profs)), []);

  function onChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  }

  function validate() {
    if (!form.name.trim()) return "Course name is required";
    const cap = Number(form.capacity);
    if (!cap || cap <= 0) return "Capacity must be a positive number";
    return null;
  }

  function createCourse(e) {
    e.preventDefault();
    const err = validate();
    if (err) return alert("⚠️ " + err);

    const newCourse = {
      id: Date.now(),
      name: form.name.trim(),
      capacity: Number(form.capacity),
      professorId: form.professorId || "",
      students: 0,
      active: true,
      createdAt: Date.now(),
    };
    setCourses((c) => [newCourse, ...c]);
    setForm({ name: "", capacity: "", professorId: "" });
  }

  function openEdit(course) {
    setEditing({ ...course });
  }
  function applyEdit() {
    const err =
      !editing.name.trim()
        ? "Course name is required"
        : !Number(editing.capacity)
        ? "Capacity must be a positive number"
        : null;
    if (err) return alert("⚠️ " + err);

    setCourses((list) =>
      list.map((c) => (c.id === editing.id ? { ...c, ...editing, capacity: Number(editing.capacity) } : c))
    );
    setEditing(null);
  }

  function removeCourse(id) {
    if (!window.confirm("Delete this course permanently?")) return;
    setCourses((c) => c.filter((x) => x.id !== id));
  }

  function openCourse(course) {
    alert(
      `Course: ${course.name}\nCapacity: ${course.capacity}\nProfessor: ${
        profs.find((p) => String(p.id) === String(course.professorId))?.name || "—"
      }`
    );
  }

  // derived view
  const filteredSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = courses.filter((c) => {
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        String(c.capacity).includes(q) ||
        (profs.find((p) => String(p.id) === String(c.professorId))?.name || "")
          .toLowerCase()
          .includes(q);

      const matchesProf = profFilter === "All" || String(c.professorId) === String(profFilter);
      return matchesQuery && matchesProf;
    });

    if (sort === "name-asc") out = out.slice().sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "name-desc") out = out.slice().sort((a, b) => b.name.localeCompare(a.name));
    if (sort === "cap-asc") out = out.slice().sort((a, b) => a.capacity - b.capacity);
    if (sort === "cap-desc") out = out.slice().sort((a, b) => b.capacity - a.capacity);

    return out;
  }, [courses, query, sort, profFilter, profs]);

  function profName(id) {
    return profs.find((p) => String(p.id) === String(id))?.name || "—";
  }

  return (
    <div className="course-page">
      <h1 className="page-title">Courses</h1>

      {/* Create panel — matches Student register styling */}
      <div className="course-create">
        <h2 className="course-create-title">Create Course</h2>
        <form className="course-create-grid" onSubmit={createCourse}>
          <input
            className="input"
            name="name"
            placeholder="Course name*"
            value={form.name}
            onChange={onChange}
          />
          <input
            className="input"
            name="capacity"
            type="number"
            min="1"
            placeholder="Capacity*"
            value={form.capacity}
            onChange={onChange}
          />
          <select
            className="select"
            name="professorId"
            value={form.professorId}
            onChange={onChange}
          >
            <option value="">Assign professor (optional)</option>
            {profs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button className="btn-create" type="submit">
            Create
          </button>
        </form>
        <p className="course-hint">Name and capacity are mandatory. Professor is optional.</p>
      </div>

      {/* Filter button like Students page */}
      <div className="course-filterbar">
        <button className="filter-trigger" onClick={() => setFilterOpen((s) => !s)}>
          Filter
        </button>

        {query && <span className="chip-inline">Query: {query}</span>}
        {profFilter !== "All" && (
          <span className="chip-inline">Professor: {profName(profFilter)}</span>
        )}
        {sort !== "none" && (
          <span className="chip-inline">
            {sort === "name-asc" && "Name A→Z"}
            {sort === "name-desc" && "Name Z→A"}
            {sort === "cap-asc" && "Capacity ↑"}
            {sort === "cap-desc" && "Capacity ↓"}
          </span>
        )}

        {filterOpen && (
          <div className="filter-panel">
            <div className="filter-grid">
              <input
                className="input"
                placeholder="Search by course / professor / capacity…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />

              <select
                className="select"
                value={profFilter}
                onChange={(e) => setProfFilter(e.target.value)}
              >
                <option value="All">All professors</option>
                {profs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="none">No sorting</option>
                <option value="name-asc">Name A → Z</option>
                <option value="name-desc">Name Z → A</option>
                <option value="cap-asc">Capacity low → high</option>
                <option value="cap-desc">Capacity high → low</option>
              </select>
            </div>

            <div className="filter-actions">
              <button
                className="btn clear"
                onClick={() => {
                  setQuery("");
                  setProfFilter("All");
                  setSort("none");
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
      </div>

      {/* List */}
      <div className="course-list card">
        <h2 className="section-title">Courses List</h2>

        {filteredSorted.length === 0 ? (
          <div className="muted">No courses</div>
        ) : (
          <div className="table-wrap">
            <table className="course-table">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Professor</th>
                  <th>Capacity</th>
                  <th>Students</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSorted.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="course-name">{c.name}</div>
                      <div className="muted small">Created {new Date(c.createdAt).toLocaleDateString()}</div>
                    </td>
                    <td>
                      <span className="dept-badge">{profName(c.professorId)}</span>
                    </td>
                    <td>{c.capacity}</td>
                    <td>{c.students}</td>
                    <td>
                      <span className={`status-pill ${c.active ? "on" : "off"}`}>
                        {c.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="row-actions">
                      <button className="btn edit" onClick={() => openEdit(c)}>
                        Edit
                      </button>
                      <button className="btn del" onClick={() => removeCourse(c.id)}>
                        Delete
                      </button>
                      <button className="btn view" onClick={() => openCourse(c)}>
                        Open
                      </button>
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
            <h3>Edit Course</h3>
            <div className="two-col" style={{ marginTop: 8 }}>
              <div>
                <label>Name</label>
                <input
                  className="input"
                  value={editing.name}
                  onChange={(e) => setEditing((st) => ({ ...st, name: e.target.value }))}
                />
              </div>
              <div>
                <label>Capacity</label>
                <input
                  className="input"
                  type="number"
                  min="1"
                  value={editing.capacity}
                  onChange={(e) =>
                    setEditing((st) => ({ ...st, capacity: e.target.value }))
                  }
                />
              </div>
              <div>
                <label>Professor</label>
                <select
                  className="select"
                  value={editing.professorId || ""}
                  onChange={(e) =>
                    setEditing((st) => ({ ...st, professorId: e.target.value }))
                  }
                >
                  <option value="">—</option>
                  {profs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>Status</label>
                <select
                  className="select"
                  value={editing.active ? "1" : "0"}
                  onChange={(e) =>
                    setEditing((st) => ({ ...st, active: e.target.value === "1" }))
                  }
                >
                  <option value="1">Active</option>
                  <option value="0">Inactive</option>
                </select>
              </div>
            </div>

            <div style={{ marginTop: 12, textAlign: "right" }}>
              <button className="btn-small outline" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button className="btn-small" style={{ marginLeft: 8 }} onClick={applyEdit}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
