// src/App.jsx
import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";

import Sidebar from "./components/UI/Sidebar";
import Navbar from "./components/UI/Navbar";

import Dashboard from "./pages/Dashboard";
import Students from "./pages/Students";
import Professors from "./pages/Professors";
import Courses from "./pages/Courses";
import AttendancePage from "./pages/AttendancePage";
import Recognition from "./pages/Recognition";
import Reports from "./pages/Reports";

import "./style.css";

export default function App() {
  return (
    <Router>
      <div className="app-shell">
        <Sidebar />

        <div className="main">
          {/* Navbar: minimal header — NO Settings / Logout here */}
          <Navbar />

          <div className="page-content">
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/students" element={<Students />} />
              <Route path="/professors" element={<Professors />} />
              <Route path="/courses" element={<Courses />} />
              <Route path="/attendance" element={<AttendancePage />} />
              <Route path="/recognition" element={<Recognition />} />
              <Route path="/reports" element={<Reports />} />
              {/* add other routes as needed */}
            </Routes>
          </div>
        </div>
      </div>
    </Router>
  );
}
