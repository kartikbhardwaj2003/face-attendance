// src/main.jsx
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./style.css";   // match your actual style filename

const container = document.getElementById("root");
createRoot(container).render(<App />);
