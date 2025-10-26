import React from "react";
import Card from "../components/UI/Card";

export default function Reports() {
  return (
    <div className="content-wrapper">
      <h2>Attendance Reports</h2>
      <Card title="Download CSV">
        <button className="btn">Export Attendance Data</button>
      </Card>
    </div>
  );
}
