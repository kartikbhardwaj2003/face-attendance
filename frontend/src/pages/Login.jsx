// src/pages/Login.jsx
import React, { useState } from "react";

export default function Login({ onLogin }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("professor");

  const submit = (e) => {
    e.preventDefault();
    if(!name.trim()) return alert("Enter name");
    onLogin({ name: name.trim(), role });
  };

  return (
    <div style={{ maxWidth:720 }}>
      <div className="card">
        <h3>Sign in</h3>
        <form onSubmit={submit} style={{ display:"grid", gap:8 }}>
          <input className="input" placeholder="Your name" value={name} onChange={e=>setName(e.target.value)} />
          <select className="input" value={role} onChange={e=>setRole(e.target.value)}>
            <option value="professor">Professor</option>
            <option value="admin">Admin</option>
            <option value="student">Student</option>
          </select>
          <div style={{ display:"flex", gap:8 }}>
            <button className="btn">Sign in</button>
            <button type="button" className="btn outline" onClick={()=>{ setName("Demo Prof"); onLogin({ name:"Demo Prof", role:"professor" }) }}>Demo</button>
          </div>
        </form>
      </div>
    </div>
  );
}
