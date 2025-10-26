// src/pages/Register.jsx
import React, { useState } from "react";

export default function Register({ onRegister }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("professor");

  const submit = (e) => {
    e.preventDefault();
    if(!name.trim()) return alert("Enter name");
    const user = { name: name.trim(), role };
    onRegister(user);
  };

  return (
    <div style={{ maxWidth:720 }}>
      <div className="card">
        <h3>Create account (demo)</h3>
        <form onSubmit={submit} style={{ display:"grid", gap:8 }}>
          <input className="input" placeholder="Full name" value={name} onChange={e=>setName(e.target.value)} />
          <select className="input" value={role} onChange={e=>setRole(e.target.value)}>
            <option value="professor">Professor</option>
            <option value="admin">Admin</option>
            <option value="student">Student</option>
          </select>
          <button className="btn">Create</button>
        </form>
      </div>
    </div>
  );
}
