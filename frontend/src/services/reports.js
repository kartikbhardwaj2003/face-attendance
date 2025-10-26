// src/services/reports.js
// lightweight reporting helpers (works with localStore attendance format)

function safeArray(a) { return Array.isArray(a) ? a : []; }

/**
 * attendance: array of { student_id, student_name, course_id, timestamp, status }
 * options: { days } last N days timeframe for timeseries (if attendance empty, returns last N days with zeros)
 */
export function attendanceTimeseries(attendance, options = {}) {
  const days = options.days || 30;
  const now = new Date();
  // build last N days labels
  const labels = Array.from({ length: days }).map((_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - (days - 1 - i));
    return d.toLocaleDateString();
  });

  const buckets = labels.reduce((acc, l) => { acc[l] = 0; return acc; }, {});
  safeArray(attendance).forEach(r => {
    const date = new Date(r.timestamp);
    if (isNaN(date)) return;
    const key = date.toLocaleDateString();
    if (key in buckets) buckets[key] += 1;
  });

  const counts = labels.map(l => buckets[l] || 0);
  return { labels, counts };
}

/**
 * Show attendance count per course (sorted descending).
 * courses: array of courses [{id, name}]
 */
export function attendancePerCourse(attendance, courses = []) {
  const map = {};
  safeArray(attendance).forEach(r => {
    const cid = r.course_id || "__no_course__";
    map[cid] = (map[cid] || 0) + 1;
  });
  const rows = Object.keys(map).map(cid => {
    const courseObj = (courses || []).find(c => c.id === cid) || null;
    return { courseId: cid, courseName: courseObj ? courseObj.name : (cid === "__no_course__" ? "Unassigned" : cid), count: map[cid] };
  }).sort((a, b) => b.count - a.count);
  return rows;
}

/**
 * Top students by attendance counts
 */
export function topStudents(attendance, options = {}) {
  const top = options.top || 10;
  const map = {};
  safeArray(attendance).forEach(r => {
    if (!r.student_id) return;
    map[r.student_id] = map[r.student_id] || { student_id: r.student_id, name: r.student_name || r.student_id, count: 0 };
    map[r.student_id].count += 1;
  });
  return Object.values(map).sort((a, b) => b.count - a.count).slice(0, top);
}

/**
 * Export attendance (array) to CSV Blob.
 * Basic CSV: student_id,student_name,course_id,timestamp,status
 */
export function exportAttendanceCSV(attendance) {
  const rows = safeArray(attendance);
  const header = ["student_id","student_name","course_id","timestamp","status"];
  const lines = [header.join(",")];
  rows.forEach(r => {
    const cells = [r.student_id || "", r.student_name || "", r.course_id || "", r.timestamp || "", r.status || ""];
    // escape quotes by doubling them
    const esc = cells.map(c => `"${String(c).replace(/"/g, '""')}"`);
    lines.push(esc.join(","));
  });
  const csv = lines.join("\r\n");
  return new Blob([csv], { type: "text/csv;charset=utf-8;" });
}

export default {
  attendanceTimeseries,
  attendancePerCourse,
  topStudents,
  exportAttendanceCSV
};
