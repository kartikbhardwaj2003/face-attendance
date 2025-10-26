// frontend/src/services/api.js
// Complete API adapter: exports both "new" backend names (registerFace, recognizeFace, etc.)
// and the "old" frontend names (registerStudent, listStudents, listCourses, etc.)
// If backend endpoints missing, it falls back to localStorage so UI pages remain functional.

// Base backend URL
const BASE = (process.env.REACT_APP_API_BASE || "http://127.0.0.1:8000").replace(/\/$/, "");
function log(...args) { console.log("[api]", ...args); }

// low-level request wrapper using fetch
async function requestRaw(path, opts = {}) {
  const url = BASE + path;
  log("request", opts.method || "GET", url);
  try {
    const response = await fetch(url, opts);
    const ct = response.headers.get("content-type") || "";
    if (!response.ok) {
      const text = await response.text().catch(()=>null);
      const err = new Error(`HTTP ${response.status} ${response.statusText} (${url}) - ${text || ""}`);
      err.status = response.status;
      err.body = text;
      throw err;
    }
    if (ct.includes("application/json")) return await response.json();
    if (ct.includes("text/csv") || ct.includes("application/octet-stream") || ct.includes("application/vnd")) {
      return await response.blob();
    }
    return await response.text();
  } catch (err) {
    log("request error", err);
    throw err;
  }
}

// Try a list of paths until one succeeds. Returns result or throws last error.
async function tryPaths(paths, { method="GET", body=null, headers={} } = {}) {
  let lastErr = null;
  for (const p of paths) {
    try {
      const opts = { method, headers };
      if (body instanceof FormData) {
        opts.body = body;
      } else if (body != null && typeof body === "object" && !(body instanceof Blob)) {
        opts.body = JSON.stringify(body);
        opts.headers = { "Content-Type":"application/json", ...headers };
      } else if (typeof body === "string" || body instanceof Blob) {
        opts.body = body;
      }
      const res = await requestRaw(p, opts);
      return res;
    } catch (err) {
      lastErr = err;
      // try next path
    }
  }
  throw lastErr || new Error("No available path");
}

/* ---------------------------
   Back-end aware functions
   --------------------------- */

// New backend routes (you confirmed these exist)
export async function registerFace(formData) {
  // expects FormData with fields: name, roll, course_id (optional), photo/file
  return await tryPaths(["/register_face", "/register"], { method: "POST", body: formData });
}

export async function recognizeFace(formData) {
  // expects FormData with file field
  return await tryPaths(["/recognize_face", "/recognize", "/infer", "/api/recognize"], { method: "POST", body: formData });
}

export async function markAttendance(studentId, courseId = null) {
  const payload = { student_id: studentId };
  if (courseId) payload.course_id = courseId;
  return await tryPaths(["/attendance/mark", "/api/attendance/mark", "/attendance"], { method: "POST", body: payload });
}

export async function exportAttendanceCSV() {
  // returns a Blob (CSV) — caller must handle download
  return await tryPaths(["/attendance/export", "/api/attendance/export"], { method: "GET" });
}

export async function ping() {
  return await tryPaths(["/", "/api/"], { method: "GET" }).catch(()=>null);
}

/* ---------------------------
   Backwards-compatible aliases and list/create/delete functions
   If backend doesn't provide these, use localStorage fallback.
   --------------------------- */

const LOCAL_KEY = "face_attendance_local_db_v1";

// local DB structure { students:[], professors:[], courses:[] }
function localDbLoad() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return { students:[], professors:[], courses:[] };
    return JSON.parse(raw);
  } catch (e) {
    console.error("localDbLoad err", e);
    return { students:[], professors:[], courses:[] };
  }
}
function localDbSave(db) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(db));
}

// Generate simple unique id
function genId(prefix="x") {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2,7);
}

/* STUDENTS */

// Try backend endpoints then fallback to local
export async function listStudents() {
  try {
    const res = await tryPaths(["/api/students", "/students", "/students/list", "/api/students/list"], { method: "GET" });
    return res;
  } catch (err) {
    log("listStudents: backend missing -> using localStorage fallback");
    const db = localDbLoad();
    return db.students || [];
  }
}

// registerStudent: backward-compatible wrapper for registerFace
// Accepts FormData or object { name, roll, course_id, photoFile }
export async function registerStudent(payload) {
  // If payload is plain object, convert to FormData
  let form;
  if (payload instanceof FormData) {
    form = payload;
  } else {
    form = new FormData();
    if (payload.name) form.append("name", payload.name);
    if (payload.roll) form.append("roll", payload.roll);
    if (payload.course_id) form.append("course_id", payload.course_id);
    if (payload.photo) form.append("photo", payload.photo);
  }

  // First try actual backend register endpoints
  try {
    const resp = await registerFace(form);
    // If backend returns student info, optionally store in local fallback as well
    try {
      const db = localDbLoad();
      if (resp && resp.id) {
        // ensure not duplicate
        if (!db.students.find(s=>s.id===resp.id)) {
          db.students.push(resp);
          localDbSave(db);
        }
      }
    } catch(e){}
    return resp;
  } catch (err) {
    // fallback: save locally and return created record
    log("registerStudent: backend unreachable, saving locally");
    const db = localDbLoad();
    const id = genId("t");
    const student = { id, name: payload.name || "Unknown", roll: payload.roll || null, created_at: new Date().toISOString() };
    db.students.push(student);
    localDbSave(db);
    return student;
  }
}

/* PROFESSORS */

export async function listProfessors() {
  try {
    const res = await tryPaths(["/api/professors", "/professors", "/professors/list"], { method: "GET" });
    return res;
  } catch (err) {
    log("listProfessors: backend missing -> using localStorage fallback");
    const db = localDbLoad();
    return db.professors || [];
  }
}

export async function createProfessor(payload) {
  try {
    return await tryPaths(["/api/professors", "/professors"], { method: "POST", body: payload });
  } catch (err) {
    log("createProfessor fallback to local");
    const db = localDbLoad();
    const p = { id: genId("p"), name: payload.name || "Unknown", email: payload.email||null };
    db.professors.push(p);
    localDbSave(db);
    return p;
  }
}

/* COURSES */

export async function listCourses() {
  try {
    const res = await tryPaths(["/api/courses", "/courses", "/courses/list"], { method: "GET" });
    return res;
  } catch (err) {
    log("listCourses: backend missing -> using localStorage fallback");
    const db = localDbLoad();
    return db.courses || [];
  }
}

export async function createCourse(payload) {
  try {
    return await tryPaths(["/api/courses", "/courses"], { method: "POST", body: payload });
  } catch (err) {
    log("createCourse fallback to local");
    const db = localDbLoad();
    const c = { id: genId("c"), title: payload.title || "Untitled", students: payload.students || [] };
    db.courses.push(c);
    localDbSave(db);
    return c;
  }
}

export async function deleteCourse(courseId) {
  try {
    return await tryPaths([`/api/courses/${courseId}`, `/courses/${courseId}`], { method: "DELETE" });
  } catch (err) {
    log("deleteCourse fallback to local");
    const db = localDbLoad();
    db.courses = (db.courses||[]).filter(c=>c.id!==courseId);
    localDbSave(db);
    return { ok:true };
  }
}

/* INFERENCE alias (old name inferFace -> new recognizeFace) */
export async function inferFace(formData) {
  return await recognizeFace(formData);
}

/* ATTENDANCE helpers */

// markAttendance already exported above; also provide old name markAttendanceOld just in case
export { markAttendance as markAttendanceOld };

/* Export default object for older imports */
export default {
  // new names
  registerFace,
  recognizeFace,
  markAttendance,
  exportAttendanceCSV,
  ping,
  // old names / aliases
  registerStudent,
  listStudents,
  listProfessors,
  createProfessor,
  listCourses,
  createCourse,
  deleteCourse,
  inferFace,
  // convenience
  exportAttendanceCSV
};
// ---- put near the other helpers ----
function ensureFileKey(fd) {
  // if caller used "image", "photo" or "frame", normalize to the key the backend expects: "file"
  if (!fd.has("file")) {
    for (const k of ["image", "photo", "frame", "img"]) {
      const v = fd.get(k);
      if (v) { fd.set("file", v); fd.delete(k); break; }
    }
  }
  return fd;
}
