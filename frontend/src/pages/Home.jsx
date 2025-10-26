// src/pages/Home.jsx
import React, {useEffect, useState} from "react";
import Card from "../components/UI/Card";
import { getOverview, getRecentActivity, createStudent } from "../services/api";

export default function Home(){
  const [overview,setOverview] = useState({totalRecords:0, uniqueStudents:0, courses:0});
  const [activity,setActivity] = useState([]);
  useEffect(()=>{ fetch(); },[]);
  async function fetch(){
    try{
      const o = await getOverview();
      setOverview(o);
      const a = await getRecentActivity();
      setActivity(a);
    }catch(e){ console.warn(e); }
  }
  return (
    <div>
      <h2>Face Attendance</h2>
      <div style={{display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12}}>
        <Card title="Total records">
          <div style={{fontSize:22,fontWeight:700}}>{overview.totalRecords}</div>
          <div className="muted">Total logged attendance</div>
        </Card>
        <Card title="Unique students">
          <div style={{fontSize:22,fontWeight:700}}>{overview.uniqueStudents}</div>
          <div className="muted">Distinct student ids</div>
        </Card>
        <Card title="Courses">
          <div style={{fontSize:22,fontWeight:700}}>{overview.courses}</div>
          <div className="muted">Active courses</div>
        </Card>
      </div>

      <div style={{marginTop:18, display:"grid", gridTemplateColumns:"1fr 340px", gap:16}}>
        <div>
          <Card title="Quick actions">
            {/* buttons: Register, Start recognition, Export CSV */}
          </Card>
        </div>
        <div>
          <Card title="Activity feed">
            {activity.length===0 ? <div className="muted">No activity</div> :
              activity.map(it=> <div key={it.id}>{it.message} <div className="muted">{it.timestamp}</div></div>)
            }
          </Card>
        </div>
      </div>
    </div>
  );
}
