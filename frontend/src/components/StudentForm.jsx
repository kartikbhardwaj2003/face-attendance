import React, { useState, useEffect } from "react";
import { registerStudentWithImages, listCourses } from "../services/api";

export default function StudentForm({ onSuccess }) {
  const [form, setForm] = useState({ name: "", roll: "", course: "" });
  const [photo, setPhoto] = useState(null);
  const [courses, setCourses] = useState([]);

  useEffect(() => {
    async function load() {
      const cs = await listCourses();
      setCourses(cs || []);
    }
    load();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    const fd = new FormData();
    fd.append("name", form.name);
    fd.append("roll", form.roll);
    if (form.course) fd.append("course_id", form.course);
    if (photo) fd.append("photo", photo);
    await registerStudentWithImages(fd);
    setForm({ name: "", roll: "", course: "" });
    setPhoto(null);
    if (onSuccess) onSuccess();
    alert("Student registered!");
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
      <input
        placeholder="Full Name"
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
      />
      <input
        placeholder="Roll Number"
        value={form.roll}
        onChange={(e) => setForm({ ...form, roll: e.target.value })}
      />
      <select value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })}>
        <option value="">Select course</option>
        {courses.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
      <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files[0])} />
      <button type="submit">Register</button>
    </form>
  );
}
