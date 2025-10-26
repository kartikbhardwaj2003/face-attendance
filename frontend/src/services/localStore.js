// src/services/localStore.js
const KEY = "fa_state_v2";

/*
State schema:
{
  courses: [{ id, name, maxStudents, professorId, students: [studentId...] }],
  professors: [{ id, name }],
  students: { id: { id, name, created_at } }, // map
  attendance: [{ student_id, student_name, course_id, timestamp, status }]
}
*/

const defaults = {
  courses: [{ id: "c_demo", name: "IDC409 - Intro DS", maxStudents: 200, professorId: null, students: [] }],
  professors: [],
  students: {},
  attendance: [],
};

function loadState() {
  try {
    const s = localStorage.getItem(KEY);
    return s ? JSON.parse(s) : JSON.parse(JSON.stringify(defaults));
  } catch {
    return JSON.parse(JSON.stringify(defaults));
  }
}
function saveState(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}
function uid(prefix = "") {
  return `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 8999 + 1000)}`;
}

/* read */
export function getState() {
  return loadState();
}

/* courses */
export function listCourses() {
  return loadState().courses;
}
export function createCourse({ name, maxStudents = 200 }) {
  const state = loadState();
  const c = { id: uid("c_"), name, maxStudents: Number(maxStudents) || 200, professorId: null, students: [] };
  state.courses.unshift(c);
  saveState(state);
  return c;
}
export function updateCourse(id, patch) {
  const state = loadState();
  state.courses = state.courses.map(c => c.id === id ? { ...c, ...patch } : c);
  saveState(state);
  return state.courses.find(c => c.id === id);
}
export function deleteCourse(id) {
  const state = loadState();
  state.courses = state.courses.filter(c => c.id !== id);
  saveState(state);
}

/* professors */
export function listProfessors() {
  return loadState().professors;
}
export function createProfessor({ name }) {
  const state = loadState();
  const p = { id: uid("p_"), name };
  state.professors.unshift(p);
  saveState(state);
  return p;
}
export function deleteProfessor(id) {
  const state = loadState();
  state.professors = state.professors.filter(p => p.id !== id);
  // remove assignment
  state.courses = state.courses.map(c => c.professorId === id ? { ...c, professorId: null } : c);
  saveState(state);
}

/* students */
export function listStudents() {
  return Object.values(loadState().students);
}
export function createStudent({ name }) {
  const state = loadState();
  const id = uid("s_");
  const s = { id, name, created_at: new Date().toISOString() };
  state.students[id] = s;
  saveState(state);
  return s;
}
export function deleteStudent(id) {
  const state = loadState();
  delete state.students[id];
  state.courses = state.courses.map(c => ({ ...c, students: (c.students || []).filter(x => x !== id) }));
  saveState(state);
}
export function enrollStudent(courseId, studentId) {
  const state = loadState();
  state.courses = state.courses.map(c => c.id === courseId ? { ...c, students: [...new Set([...(c.students||[]), studentId])] } : c);
  saveState(state);
}
export function unenrollStudent(courseId, studentId) {
  const state = loadState();
  state.courses = state.courses.map(c => c.id === courseId ? { ...c, students: (c.students||[]).filter(x => x !== studentId) } : c);
  saveState(state);
}

/* attendance */
export function listAttendance() {
  return loadState().attendance;
}
export function markAttendance({ student_id, course_id }) {
  const state = loadState();
  const name = (state.students[student_id] && state.students[student_id].name) || student_id;
  const rec = { student_id, student_name: name, course_id: course_id || null, timestamp: new Date().toISOString(), status: "Present" };
  state.attendance.unshift(rec);
  saveState(state);
  return rec;
}
export function clearAttendance() {
  const state = loadState();
  state.attendance = [];
  saveState(state);
}

/* replace entire state (for import) */
export function replaceState(obj) {
  saveState(obj);
}

export default {
  getState, listCourses, createCourse, updateCourse, deleteCourse,
  listProfessors, createProfessor, deleteProfessor,
  listStudents, createStudent, deleteStudent, enrollStudent, unenrollStudent,
  listAttendance, markAttendance, clearAttendance, replaceState
};
