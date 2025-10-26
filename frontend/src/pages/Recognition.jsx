import React, { useEffect, useMemo, useRef, useState } from "react";
import "../style.css";

// Try to use your API helpers if they exist.
// (Earlier in your project these were exported: ping, recognizeFace, markAttendance.)
let api = {};
try {
  // If your services/api exports are named differently, this import will still succeed
  // (undefined functions are detected and we fallback to raw fetch below).
  api = require("../services/api");
} catch (_) { /* ignore */ }

const has = (fn) => typeof fn === "function";

const BACKEND = "http://127.0.0.1:8000"; // adjust if needed
const RECOGNIZE_PATHS = [
  "/recognize_face",
  "/api/recognize",
  "/recognize" // a few common variants
];
const MARK_PATHS = [
  "/attendance/mark",
  "/api/attendance/mark"
];

export default function Recognition() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const [live, setLive] = useState(false);

  const [status, setStatus] = useState({ type: "idle", msg: "Camera idle" });
  const [courseId, setCourseId] = useState(""); // optional
  const [threshold, setThreshold] = useState(0.75); // 0..1
  const [autoMark, setAutoMark] = useState(true);

  // for UI presentation only
  const [candidates, setCandidates] = useState([]);
  const [lastMatch, setLastMatch] = useState(null);

  // light local caches (same keys used elsewhere in your app)
  const students = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("face_attendance_students_v1") || "[]");
    } catch { return []; }
  }, []);
  const courses = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("face_attendance_courses_v1") || "[]");
    } catch { return []; }
  }, []);

  useEffect(() => {
    // stop camera when leaving page
    return () => stopCamera();
    // eslint-disable-next-line
  }, []);

  async function startCamera() {
    try {
      if (!navigator?.mediaDevices?.getUserMedia) {
        setStatus({ type: "error", msg: "This browser doesn’t support camera API." });
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setLive(true);
        setStatus({ type: "ok", msg: "Camera started" });
      } else {
        setStatus({ type: "error", msg: "Video element not ready." });
      }
    } catch (err) {
      setStatus({
        type: "error",
        msg:
          "Unable to open camera. Check permissions and that no other app is using the webcam."
      });
      console.error("startCamera error", err);
    }
  }

  function stopCamera() {
    try {
      const stream = streamRef.current;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    } catch (_) {}
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setLive(false);
    setStatus({ type: "idle", msg: "Camera stopped" });
  }

  function drawToCanvas() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return null;

    const w = video.videoWidth || 640;
    const h = video.videoHeight || 480;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, w, h);
    return canvas;
  }

  async function snapshotBlob() {
    const canvas = drawToCanvas();
    if (!canvas) return null;
    return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  }

  async function callRecognize(formData) {
    // 1) Use services/api if available
    if (has(api.recognizeFace)) {
      try {
        const r = await api.recognizeFace(formData);
        return r?.data ?? r;
      } catch (e) {
        console.warn("services/api recognizeFace failed:", e);
      }
    }
    // 2) Raw fetch fallbacks
    for (const path of RECOGNIZE_PATHS) {
      try {
        const r = await fetch(BACKEND + path, {
          method: "POST",
          body: formData
        });
        if (r.ok) return await r.json();
      } catch (e) {
        // try next path
      }
    }
    throw new Error("No recognition endpoint responded.");
  }

  async function callMark(studentId) {
    // services/api if present
    if (has(api.markAttendance)) {
      try {
        const body = { studentId, courseId: courseId || undefined, status: "present" };
        const r = await api.markAttendance(body);
        return r?.data ?? r;
      } catch (e) {
        console.warn("services/api markAttendance failed:", e);
      }
    }
    // fallback raw fetch
    for (const path of MARK_PATHS) {
      try {
        const r = await fetch(BACKEND + path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId, courseId: courseId || undefined, status: "present" })
        });
        if (r.ok) return await r.json();
      } catch (e) {
        // try next
      }
    }
    // As a last resort, write to localStorage demo attendance so the UI reacts
    try {
      const ATT_KEY = "face_attendance_records_v1";
      const list = JSON.parse(localStorage.getItem(ATT_KEY) || "[]");
      list.unshift({
        id: Date.now(),
        ts: new Date().toISOString(),
        studentId,
        name: students.find((s) => s.id === studentId)?.name || "Unknown",
        roll: students.find((s) => s.id === studentId)?.roll || "",
        courseId: courseId || "",
        status: "Present"
      });
      localStorage.setItem(ATT_KEY, JSON.stringify(list));
      return { ok: true, demo: true };
    } catch (_) {}
    return { ok: false };
  }

  // Normalize various possible response shapes from the backend
  function parseRecognition(resp) {
    // Expected shapes this handles:
    // { match: {studentId,name,roll,confidence}, candidates:[{studentId,confidence},...] }
    // { label, score } (classic single prediction)
    // { candidates:[{label,score} ...] }
    // { best: {id, score}, all: [...] }
    let list = [];

    if (resp?.candidates?.length) {
      list = resp.candidates.map((c) => {
        const id = c.studentId ?? c.id ?? c.label ?? c.student_id ?? c.student;
        const conf = c.confidence ?? c.score ?? c.similarity ?? 0;
        return { id, confidence: Number(conf) || 0 };
      });
    } else if (resp?.match) {
      const m = resp.match;
      list = [{ id: m.studentId ?? m.id ?? m.label, confidence: m.confidence ?? m.score ?? 0 }];
    } else if (resp?.label) {
      list = [{ id: resp.label, confidence: resp.score ?? 0 }];
    } else if (resp?.best) {
      list = [{ id: resp.best.id, confidence: resp.best.score ?? 0 }];
    }

    // Attach name/roll if we can map locally
    list = list
      .filter((x) => x.id != null)
      .map((x) => {
        const byId = students.find((s) => String(s.id) === String(x.id));
        const byRoll = students.find((s) => String(s.roll).toLowerCase() === String(x.id).toLowerCase());
        const s = byId || byRoll;
        return {
          ...x,
          name: s?.name || "Unknown",
          roll: s?.roll || ""
        };
      });

    // Sort high → low confidence
    list.sort((a, b) => (b.confidence || 0) - (a.confidence || 0));
    return list;
  }

  async function scanOnce() {
    try {
      if (!live) {
        await startCamera();
      }
      setStatus({ type: "busy", msg: "Capturing…" });
      const blob = await snapshotBlob();
      if (!blob) {
        setStatus({ type: "error", msg: "Could not capture from camera." });
        return;
      }

      const fd = new FormData();
      fd.append("image", blob, "frame.jpg");
      // Add anything your backend expects:
      if (courseId) fd.append("courseId", courseId);

      setStatus({ type: "busy", msg: "Recognizing…" });
      const resp = await callRecognize(fd);
      const list = parseRecognition(resp);
      setCandidates(list);

      if (list.length === 0) {
        setLastMatch(null);
        setStatus({ type: "warn", msg: "No faces or no matches." });
        return;
      }

      const top = list[0];
      setLastMatch(top);
      const conf = Number(top.confidence || 0);

      if (autoMark && conf >= threshold) {
        setStatus({ type: "busy", msg: "Auto-marking attendance…" });
        await callMark(students.find((s) =>
          String(s.id) === String(top.id) || String(s.roll).toLowerCase() === String(top.id).toLowerCase()
        )?.id ?? top.id);
        setStatus({ type: "ok", msg: `Marked present: ${top.name} (${(conf * 100).toFixed(1)}%)` });
      } else {
        setStatus({
          type: conf >= threshold ? "ok" : "warn",
          msg:
            conf >= threshold
              ? `Match ready. Click "Mark Present" if needed.`
              : `Low confidence (${(conf * 100).toFixed(1)}%) — raise threshold or rescan.`
        });
      }
    } catch (e) {
      console.error(e);
      setStatus({ type: "error", msg: e.message || "Recognition failed." });
    }
  }

  async function manualMark() {
    if (!lastMatch) return;
    const idFromLocal =
      students.find((s) =>
        String(s.id) === String(lastMatch.id) ||
        String(s.roll).toLowerCase() === String(lastMatch.id).toLowerCase()
      )?.id ?? lastMatch.id;
    await callMark(idFromLocal);
    setStatus({ type: "ok", msg: `Manually marked: ${lastMatch.name}` });
  }

  return (
    <div className="recog-page">
      <h1 className="page-title">Face Recognition</h1>

      {/* Status strip */}
      <div
        className={
          "status-strip " +
          (status.type === "ok"
            ? "ok"
            : status.type === "error"
            ? "err"
            : status.type === "warn"
            ? "warn"
            : status.type === "busy"
            ? "busy"
            : "idle")
        }
      >
        {status.msg}
      </div>

      <div className="recog-grid">
        {/* Left: camera */}
        <div className="card cam-card">
          <div className="cam-head">
            <div className="left">
              <div className="title-sm">Live Camera</div>
              <div className="muted-sm">
                {live ? "Streaming" : "Stopped"} · Threshold{" "}
                {(threshold * 100).toFixed(0)}%
              </div>
            </div>
            <div className="right">
              <select
                className="select"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                title="Optional course for marking"
              >
                <option value="">No course</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <label className="chk">
                <input
                  type="checkbox"
                  checked={autoMark}
                  onChange={(e) => setAutoMark(e.target.checked)}
                />
                Auto-mark
              </label>
            </div>
          </div>

          <div className="cam-wrap">
            <video ref={videoRef} className="cam-video" playsInline muted />
            <canvas ref={canvasRef} className="cam-canvas" />
          </div>

          <div className="cam-actions">
            {!live ? (
              <button className="btn-primary" onClick={startCamera}>
                Start Camera
              </button>
            ) : (
              <button className="btn-outline" onClick={stopCamera}>
                Stop Camera
              </button>
            )}
            <button className="btn-dark" onClick={scanOnce}>
              Scan Face
            </button>
            <div className="range">
              <input
                type="range"
                min="50"
                max="95"
                value={Math.round(threshold * 100)}
                onChange={(e) => setThreshold(Number(e.target.value) / 100)}
              />
              <span>{Math.round(threshold * 100)}%</span>
            </div>
          </div>
        </div>

        {/* Right: results */}
        <div className="card res-card">
          <div className="res-head">
            <div className="title-sm">Results</div>
            <div className="muted-sm">
              {lastMatch
                ? `Top: ${lastMatch.name} (${(Number(lastMatch.confidence) * 100).toFixed(1)}%)`
                : "No match yet"}
            </div>
          </div>

          {lastMatch && (
            <div className="match-banner">
              <div>
                <div className="match-name">{lastMatch.name}</div>
                <div className="muted-sm">ID/Roll: {lastMatch.roll || lastMatch.id}</div>
              </div>
              <div className="gauge">
                <div
                  className="gauge-bar"
                  style={{ width: `${Math.min(100, Number(lastMatch.confidence) * 100)}%` }}
                />
              </div>
              {!autoMark && (
                <button className="btn-primary" onClick={manualMark}>
                  Mark Present
                </button>
              )}
            </div>
          )}

          <div className="cand-list">
            {candidates.length === 0 ? (
              <div className="muted">No candidates</div>
            ) : (
              candidates.map((c, i) => (
                <div key={i} className="cand-row">
                  <div className="cand-name">
                    <strong>{c.name}</strong>
                    <div className="muted-sm">{c.roll || c.id}</div>
                  </div>
                  <div className="cand-score">
                    {(Number(c.confidence) * 100).toFixed(1)}%
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
