import React from "react";
import { Bar } from "react-chartjs-2";
import { Chart, CategoryScale, BarElement, LinearScale, Tooltip, Legend } from "chart.js";
Chart.register(CategoryScale, BarElement, LinearScale, Tooltip, Legend);

export default function AttendanceChart({ data }) {
  const chartData = {
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri"],
    datasets: [{ label: "Attendance %", data, backgroundColor: "#2563eb" }],
  };
  return <Bar data={chartData} />;
}
