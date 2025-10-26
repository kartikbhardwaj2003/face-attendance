// src/components/UI/Sidebar.jsx
import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";

/*
  Sidebar component
  - single Logout button pinned in footer
  - collapse toggle
*/

const NavItem = ({ to, label, icon }) => (
  <NavLink
    to={to}
    className={({ isActive }) => "nav-item" + (isActive ? " active" : "")}
  >
    <span className="nav-icon">{icon}</span>
    <span className="nav-label">{label}</span>
  </NavLink>
);

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();

  function handleLogout() {
    // clear session / tokens if used
    // For demo just navigate to root
    navigate("/");
  }

  return (
    <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
      <div className="brand">
        <div className="logo-badge">FA</div>
        {!collapsed && (
          <div className="brand-text">
            <div className="course">Face Attendance</div>
            <div className="subtitle"></div>
          </div>
        )}
        <button
          title="Toggle sidebar"
          onClick={() => setCollapsed((s) => !s)}
          className="collapse-btn"
        >
          {collapsed ? "→" : "←"}
        </button>
      </div>

      <nav className="nav">
        <NavItem to="/dashboard" label="Dashboard" icon="🏠" />
        <NavItem to="/students" label="Students" icon="👨‍🎓" />
        <NavItem to="/professors" label="Professors" icon="🧑‍🏫" />
        <NavItem to="/courses" label="Courses" icon="📚" />
        <NavItem to="/attendance" label="Attendance" icon="🗓️" />
        <NavItem to="/recognition" label="Recognition" icon="📷" />
        <NavItem to="/reports" label="Reports" icon="📊" />
      </nav>

      {/* Footer is pinned (absolute) so it stays visible */}
      <div className="sidebar-footer">
        <div className="user">
          <div className="user-avatar">K</div>
          {!collapsed && (
            <div>
              <div className="user-name">kartik</div>
              <div className="user-role">admin</div>
            </div>
          )}
        </div>

        <div className="footer-actions">
          {/* Settings intentionally removed — only Logout kept here */}
          <button className="btn action logout-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>
    </aside>
  );
}
