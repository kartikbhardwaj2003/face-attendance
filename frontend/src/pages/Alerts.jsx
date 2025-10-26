// src/pages/Alerts.jsx
import React from "react";
import Card from "../components/UI/Card";

export default function Alerts() {
  const items = [
    { id:1, text:"Low confidence matches detected", severity:"warning" },
    { id:2, text:"Model update available", severity:"info" },
  ];

  return (
    <div>
      <Card title="Alerts">
        {items.map(it=>(
          <div key={it.id} style={{ padding:8, borderBottom:"1px solid #f0f4f8" }}>
            <div style={{ fontWeight:700 }}>{it.text}</div>
            <div className="muted">{it.severity}</div>
          </div>
        ))}
      </Card>
    </div>
  );
}
