// src/pages/Analytics.jsx
import React, {useEffect, useState} from "react";
import LineChart from "../components/Chart/LineChart";
import BarChart from "../components/Chart/BarChart";
import { getTimeSeries, getTopStudents, getCourseBreakdown } from "../services/api";

export default function Analytics(){
  const [filters,setFilters] = useState({course:"",from: /* 7 days ago */, to: /* today */});
  const [timeSeries,setTimeSeries] = useState([]);
  useEffect(()=>{ load(); }, [filters]);
  async function load(){
    const ts = await getTimeSeries(filters);
    setTimeSeries(ts);
  }
  return (
    <div>
      <h2>Analytics</h2>
      <div className="card"><LineChart data={timeSeries}/></div>
      <div style={{display:"flex", gap:12}}>
        <div className="card" style={{flex:1}}><BarChart /* top students *//></div>
        <div style={{width:340}} className="card"><PieChart /></div>
      </div>
    </div>
  );
}
