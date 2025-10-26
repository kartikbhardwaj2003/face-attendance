// src/components/Feed/Feed.jsx
import React from "react";

export default function Feed({ items = [] }) {
  return (
    <div className="card">
      <h3>Activity Feed</h3>
      <div>
        {items.length === 0 && <div className="muted">No activity yet</div>}
        {items.map((it, idx) => (
          <div key={idx} className="feed-item">
            <div style={{ flex:1 }}>
              <div style={{ fontWeight:700 }}>{it.title}</div>
              <div className="meta">{it.meta}</div>
            </div>
            <div className="muted">{new Date(it.ts).toLocaleString()}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
