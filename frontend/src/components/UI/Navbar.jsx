// src/components/UI/Navbar.jsx
import React from "react";
import { useLocation } from "react-router-dom";

/*
  Minimal Navbar: title + small subtitle/breadcrumb.
  No settings/logout buttons here.
*/

function getBreadcrumb(pathname) {
  if (!pathname || pathname === "/") return "Dashboard";
  const seg = pathname.split("/").filter(Boolean);
  return seg.map(s => s[0].toUpperCase() + s.slice(1)).join(" • ");
}

export default function Navbar() {
  const location = useLocation();
  const crumb = getBreadcrumb(location.pathname);

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div>
          <div className="top-title">Face Attendance <span className="muted small">Admin Panel</span></div>
          <div className="breadcrumb muted">{crumb}</div>
        </div>
        {/* intentionally empty right side — no buttons here */}
        <div style={{ minWidth: 120 }} />
      </div>
    </header>
  );
}
