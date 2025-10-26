import React from "react";

export default function Card({ title, children, style = {} }) {
  return (
    <div className="card" style={style}>
      {title && <h3 style={{ marginTop: 0 }}>{title}</h3>}
      {children}
    </div>
  );
}
