import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  Activity, BedDouble, Bell, Bot, Building2, CalendarDays, Check, ChevronRight,
  CircleDollarSign, ClipboardList, DoorOpen, Download, FileText, Home, LogOut,
  MessageCircle, Plus, Search, Send, Settings, ShieldCheck, TrendingUp, User,
  Users, Utensils, Wallet, Wifi, X, Menu, ArrowUpRight, AlertCircle
} from "lucide-react";
import "./styles.css";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
const supabase = SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const DEMO_KEY = "bnr_hms_demo_v1";

const seed = {
  residents: [
    { id:"R-001", name:"Rahul Kumar", phone:"9876500001", room:"101", bed:"A", sharing:"3-sharing", rent:5000, status:"Active", email:"rahul@example.com" },
    { id:"R-002", name:"Arjun Reddy", phone:"9876500002", room:"101", bed:"B", sharing:"3-sharing", rent:5000, status:"Active", email:"arjun@example.com" },
    { id:"R-003", name:"Kiran Kumar", phone:"9876500003", room:"102", bed:"A", sharing:"2-sharing", rent:6000, status:"Active", email:"kiran@example.com" },
    { id:"R-004", name:"Sample Resident", phone:"9876500004", room:"", bed:"", sharing:"", rent:5000, status:"Pending", email:"resident@example.com" }
  ],
  rooms: [
    { id:"101", floor:"1", type:"3-sharing", beds:3, rent:5000 },
    { id:"102", floor:"1", type:"2-sharing", beds:2, rent:6000 },
    { id:"103", floor:"1", type:"3-sharing", beds:3, rent:5000 },
    { id:"201", floor:"2", type:"3-sharing", beds:3, rent:5000 },
    { id:"202", floor:"2", type:"2-sharing", beds:2, rent:6000 }
  ],
  payments: [
    { id:"P-001", residentId:"R-001", resident:"Rahul Kumar", month:"2026-12", due:5000, paid:5000, date:"2026-12-02", method:"UPI", status:"Paid" },
    { id:"P-002", residentId:"R-002", resident:"Arjun Reddy", month:"2026-12", due:5000, paid:2000, date:"2026-12-05", method:"Cash", status:"Partial" },
    { id:"P-003", residentId:"R-003", resident:"Kiran Kumar", month:"2026-12", due:6000, paid:0, date:"", method:"", status:"Pending" }
  ],
  complaints: [
    { id:"C-001", resident:"Rahul Kumar", room:"101", category:"Wi-Fi", message:"Wi-Fi is not working in the room.", status:"Open", created:"2026-12-17" },
    { id:"C-002", resident:"Arjun Reddy", room:"101", category:"Water", message:"Please check bathroom water pressure.", status:"In Progress", created:"2026-12-16" }
  ],
  announcements: [
    { id:"A-001", title:"Welcome to BNR RATTAN HMS", body:"Please use this app for rent information, food updates and maintenance complaints.", date:"2026-12-18" }
  ],
  menu: { breakfast:"Idli, sambar and chutney", lunch:"Rice, dal, curry and curd", dinner:"Chapati and vegetable curry" }
};

function loadData() {
  try { return JSON.parse(localStorage.getItem(DEMO_KEY)) || seed; } catch { return seed; }
}
function saveData(data) { localStorage.setItem(DEMO_KEY, JSON.stringify(data)); }
const money = n => "₹" + Number(n || 0).toLocaleString("en-IN");
const todayMonth = new Date().toISOString().slice(0,7);

function App() {
  const [data,setData] = useState(loadData);
  const [session,setSession] = useState(null);
  const [page,setPage] = useState("overview");
  const [mobileNav,setMobileNav] = useState(false);
  const [toast,setToast] = useState("");
  const [loginEmail,setLoginEmail] = useState("owner@bnrrattan.in");
  const [loginPass,setLoginPass] = useState("");
  const [loginRole,setLoginRole] = useState("owner");
  const [authLoading,setAuthLoading] = useState(false);

  useEffect(() => { saveData(data); }, [data]);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(()=>{});
    if (supabase) {
      supabase.auth.getSession().then(({data:{session}}) => {
        if (session) resolveSupabaseUser(session.user);
      });
      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session) resolveSupabaseUser(session.user);
        else setSession(null);
      });
      return () => listener.subscription.unsubscribe();
    }
  }, []);

  async function resolveSupabaseUser(user) {
    const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
    if (profile) setSession({ role:profile.role, name:profile.full_name || user.email, email:user.email, residentId:profile.resident_id });
  }
  async function signIn(e) {
    e.preventDefault(); setAuthLoading(true);
    if (supabase) {
      const { data: authData, error } = await supabase.auth.signInWithPassword({ email:loginEmail, password:loginPass });
      if (error) setToast(error.message);
      else await resolveSupabaseUser(authData.user);
    } else {
      const role = loginRole;
      setSession({ role, name:role === "owner" ? "Hostel Administrator" : role === "staff" ? "Hostel Staff" : "Sample Resident", email:loginEmail, residentId:"R-001" });
      setToast("Demo mode: sign-in is simulated. Connect Supabase for secure live accounts.");
    }
    setAuthLoading(false);
  }
  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    setSession(null); setPage("overview");
  }
  function notify(msg) { setToast(msg); setTimeout(()=>setToast(""),3500); }

  if (!session) return <Login {...{loginEmail,setLoginEmail,loginPass,setLoginPass,loginRole,setLoginRole,signIn,authLoading}} demo={!supabase}/>;

  const role = session.role;
  const isOwner = role === "owner" || role === "admin";
  const isStaff = role === "staff";
  const myResident = data.residents.find(r=>r.id===session.residentId) || data.residents[0];
  const nav = isOwner ? [
    ["overview","Overview",Home],["residents","Residents",Users],["rooms","Rooms & beds",BedDouble],
    ["payments","Rent & payments",Wallet],["complaints","Complaints",ClipboardList],["food","Food menu",Utensils],["announcements","Announcements",Bell],["assistant","AI assistant",Bot]
  ] : isStaff ? [
    ["complaints","Assigned complaints",ClipboardList],["food","Food menu",Utensils],["announcements","Announcements",Bell],["assistant","AI assistant",Bot]
  ] : [
    ["myhome","My hostel",Home],["mypayments","My rent",Wallet],["mycomplaints","My complaints",ClipboardList],["food","Food menu",Utensils],["announcements","Announcements",Bell],["assistant","AI assistant",Bot]
  ];

  const occupied = data.residents.filter(r=>r.status==="Active" && r.room).length;
  const capacity = 100;
  const dueTotal = data.payments.reduce((s,p)=>s+Math.max(0,p.due-p.paid),0);
  const openComplaints = data.complaints.filter(c=>c.status!=="Resolved").length;

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?"open":""}`}>
      <div className="brand"><div className="brand-mark"><Building2 size={23}/></div><div><b>BNR RATTAN</b><small>HOSTEL MANAGEMENT</small></div><button className="icon-btn mobile-close" onClick={()=>setMobileNav(false)}><X/></button></div>
      <div className="hostel-chip"><span className="live-dot"></span> ADIBATLA · 100 BED CAPACITY</div>
      <div className="nav-label">WORKSPACE</div>
      {nav.map(([id,label,Icon])=><button key={id} className={`nav-item ${page===id?"active":""}`} onClick={()=>{setPage(id);setMobileNav(false)}}><Icon size={18}/><span>{label}</span>{id==="complaints" && openComplaints>0 && isOwner && <em>{openComplaints}</em>}</button>)}
      <div className="sidebar-bottom"><div className="secure-note"><ShieldCheck size={17}/><span>Role-based access<br/><small>{supabase?"Connected authentication":"Demo mode – local data"}</small></span></div><button className="nav-item" onClick={signOut}><LogOut size={18}/>Sign out</button></div>
    </aside>
    {mobileNav && <div className="scrim" onClick={()=>setMobileNav(false)} />}
    <main className="main">
      <header className="topbar"><button className="icon-btn menu-toggle" onClick={()=>setMobileNav(true)}><Menu/></button><div className="crumb">BNR RATTAN <ChevronRight size={14}/> <span>{nav.find(n=>n[0]===page)?.[1] || "Dashboard"}</span></div><div className="top-actions"><span className="role-pill">{role.toUpperCase()}</span><div className="avatar">{(session.name||"U").slice(0,1).toUpperCase()}</div></div></header>
      <div className="content">
        {page==="overview" && isOwner && <Overview {...{occupied,capacity,dueTotal,openComplaints,data,setPage}}/>}
        {page==="residents" && isOwner && <Residents data={data} setData={setData} notify={notify}/>}
        {page==="rooms" && isOwner && <Rooms data={data} capacity={capacity}/>}
        {page==="payments" && isOwner && <Payments data={data} setData={setData} notify={notify}/>}
        {page==="complaints" && (isOwner||isStaff) && <Complaints data={data} setData={setData} notify={notify} staff={isStaff}/>}
        {page==="food" && <Food data={data} setData={setData} owner={isOwner} notify={notify}/>}
        {page==="announcements" && <Announcements data={data} setData={setData} owner={isOwner} notify={notify}/>}
        {page==="assistant" && <Assistant {...{data,session,isOwner,myResident,notify}}/>}
        {page==="myhome" && !isOwner && <MyHome resident={myResident} data={data}/>}
        {page==="mypayments" && !isOwner && <MyPayments resident={myResident} data={data}/>}
        {page==="mycomplaints" && !isOwner && <MyComplaints resident={myResident} data={data} setData={setData} notify={notify}/>}
        {isStaff && page==="complaints" && <p className="muted">Staff view: update complaint status for assigned operational work.</p>}
      </div>
      <footer className="footer">© {new Date().getFullYear()} BNR RATTAN MEN'S HOSTEL · ADIBATLA <span>HMS v1.0</span></footer>
    </main>
    {toast && <div className="toast"><Check size={17}/>{toast}</div>}
  </div>;
}

function Login({loginEmail,setLoginEmail,loginPass,setLoginPass,loginRole,setLoginRole,signIn,authLoading,demo}) {
  return <div className="login-page"><div className="login-art"><div className="login-brand"><div className="brand-mark large"><Building2 size={30}/></div><div><b>BNR RATTAN</b><small>MEN'S HOSTEL · ADIBATLA</small></div></div><div className="hero-copy"><div className="eyebrow"><span className="live-dot"></span> HOSTEL OPERATIONS, SIMPLIFIED</div><h1>One smart place<br/>to manage <i>everything.</i></h1><p>Rooms, residents, rent and daily operations — organized in one premium workspace.</p><div className="hero-stats"><div><b>100</b><small>BED CAPACITY</small></div><div><b>24/7</b><small>HMS ACCESS</small></div><div><b>AI</b><small>READY ASSISTANT</small></div></div></div><div className="art-orbit"><div className="orbit-card"><Bot size={25}/><b>AI Hostel Manager</b><small>Ask. Manage. Stay informed.</small></div><div className="orbit-ring"></div></div></div><div className="login-panel"><div className="login-card"><div className="mobile-brand"><div className="brand-mark"><Building2/></div><b>BNR RATTAN HMS</b></div><div className="eyebrow dark">WELCOME BACK</div><h2>Sign in to your<br/>workspace</h2><p className="muted">Access your hostel management portal.</p><form onSubmit={signIn}><label>Email address</label><input type="email" value={loginEmail} onChange={e=>setLoginEmail(e.target.value)} required placeholder="you@example.com"/><label>Password</label><input type="password" value={loginPass} onChange={e=>setLoginPass(e.target.value)} placeholder={demo?"Demo mode does not require a password":"Your password"} required={!demo}/>{demo && <><label>Preview role</label><select value={loginRole} onChange={e=>setLoginRole(e.target.value)}><option value="owner">Owner / Admin</option><option value="resident">Resident</option><option value="staff">Staff</option></select></>}<button className="primary full" disabled={authLoading}>{authLoading?"Signing in…":"Continue"} <ArrowUpRight size={17}/></button></form>{demo?<div className="demo-callout"><AlertCircle size={16}/> Demo mode is active. Data is stored only in this browser. Configure Supabase for real secure accounts.</div>:<div className="muted tiny">Secure authentication powered by Supabase.</div>}<div className="login-foot">BNR RATTAN MEN'S HOSTEL · ADIBATLA</div></div></div></div>;
}

function PageHead({eyebrow,title,desc,action}) { return <div className="page-head"><div><div className="eyebrow dark">{eyebrow}</div><h1>{title}</h1><p className="muted">{desc}</p></div>{action}</div>; }
function Stat({icon:Icon,label,value,sub,tone="blue"}) { return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={20}/></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-sub">{sub}</div></div>; }

function Overview({occupied,capacity,dueTotal,openComplaints,data,setPage}) {
  const pct=Math.round(occupied/capacity*100);
  return <><PageHead eyebrow="OWNER DASHBOARD" title="Good day, Administrator" desc="Here's what's happening at BNR RATTAN today." action={<span className="date-pill"><CalendarDays size={15}/>{new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}</span>}/>
    <div className="stat-grid"><Stat icon={Users} label="Active residents" value={occupied} sub={`of ${capacity} bed capacity`} tone="blue"/><Stat icon={BedDouble} label="Available beds" value={capacity-occupied} sub="Across configured capacity" tone="green"/><Stat icon={Wallet} label="Outstanding rent" value={money(dueTotal)} sub="Across payment records" tone="amber"/><Stat icon={ClipboardList} label="Open complaints" value={openComplaints} sub="Awaiting resolution" tone="violet"/></div>
    <div className="dashboard-grid"><section className="panel occupancy"><div className="panel-head"><div><h3>Hostel occupancy</h3><p className="muted">Live from resident allocations</p></div><span className="soft-tag">CAPACITY</span></div><div className="occupancy-number">{pct}% <small>occupied</small></div><div className="progress"><span style={{width:`${pct}%`}}/></div><div className="progress-legend"><span><i className="dot blue-dot"/> Occupied <b>{occupied}</b></span><span><i className="dot pale-dot"/> Available <b>{capacity-occupied}</b></span></div><button className="text-action" onClick={()=>setPage("rooms")}>View room allocation <ChevronRight size={16}/></button></section>
    <section className="panel quick"><div className="panel-head"><div><h3>Quick actions</h3><p className="muted">Common management tasks</p></div></div><button onClick={()=>setPage("residents")}><span className="quick-icon"><Plus/></span><span><b>Add resident</b><small>Register a new resident</small></span><ChevronRight/></button><button onClick={()=>setPage("payments")}><span className="quick-icon amber"><CircleDollarSign/></span><span><b>Record payment</b><small>Update rent collection</small></span><ChevronRight/></button><button onClick={()=>setPage("complaints")}><span className="quick-icon violet"><ClipboardList/></span><span><b>Review complaints</b><small>Track maintenance requests</small></span><ChevronRight/></button></section></div>
    <div className="lower-grid"><section className="panel"><div className="panel-head"><div><h3>Recent residents</h3><p className="muted">Latest resident records</p></div><button className="text-action" onClick={()=>setPage("residents")}>View all <ChevronRight size={15}/></button></div><ResidentTable residents={data.residents.slice(0,4)}/></section><section className="panel"><div className="panel-head"><div><h3>Recent complaints</h3><p className="muted">Latest reported issues</p></div><button className="text-action" onClick={()=>setPage("complaints")}>View all <ChevronRight size={15}/></button></div>{data.complaints.slice(0,3).map(c=><div className="activity-row" key={c.id}><div className="activity-icon"><Wifi size={17}/></div><div><b>{c.category} · Room {c.room}</b><small>{c.message}</small></div><Status value={c.status}/></div>)}</section></div>
  </>;
}
function Status({value}) { return <span className={`status ${String(value).toLowerCase().replace(" ","-")}`}>{value}</span>; }
function ResidentTable({residents}) { return <div className="table-wrap"><table><thead><tr><th>RESIDENT</th><th>ROOM</th><th>MONTHLY RENT</th><th>STATUS</th></tr></thead><tbody>{residents.map(r=><tr key={r.id}><td><b>{r.name}</b><small>{r.phone}</small></td><td>{r.room||"Unassigned"}</td><td>{money(r.rent)}</td><td><Status value={r.status}/></td></tr>)}</tbody></table></div>; }

function Residents({data,setData,notify}) {
  const [query,setQuery]=useState(""); const [show,setShow]=useState(false);
  const [form,setForm]=useState({name:"",phone:"",room:"",bed:"",sharing:"3-sharing",rent:"5000",email:""});
  const filtered=data.residents.filter(r=>(r.name+r.phone+r.room).toLowerCase().includes(query.toLowerCase()));
  function add(e){e.preventDefault();const id="R-"+String(Date.now()).slice(-6);setData(d=>({...d,residents:[{...form,id,rent:Number(form.rent),status:"Active"},...d.residents]}));setShow(false);setForm({name:"",phone:"",room:"",bed:"",sharing:"3-sharing",rent:"5000",email:""});notify("Resident added to this device's demo data.");}
  return <><PageHead eyebrow="PEOPLE" title="Residents" desc="Manage resident profiles and accommodation records." action={<button className="primary" onClick={()=>setShow(true)}><Plus size={17}/> Add resident</button>}/><div className="panel"><div className="toolbar"><div className="searchbox"><Search size={17}/><input placeholder="Search name, phone or room…" value={query} onChange={e=>setQuery(e.target.value)}/></div><span className="soft-tag">{filtered.length} RECORDS</span></div><ResidentTable residents={filtered}/></div>
  {show&&<Modal title="Register resident" close={()=>setShow(false)}><form className="form-grid" onSubmit={add}><Field label="Full name"><input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></Field><Field label="Mobile number"><input required value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></Field><Field label="Email"><input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></Field><Field label="Room number"><input value={form.room} onChange={e=>setForm({...form,room:e.target.value})}/></Field><Field label="Bed"><input value={form.bed} onChange={e=>setForm({...form,bed:e.target.value})}/></Field><Field label="Sharing"><select value={form.sharing} onChange={e=>setForm({...form,sharing:e.target.value})}><option>1-sharing</option><option>2-sharing</option><option>3-sharing</option></select></Field><Field label="Monthly rent (₹)"><input type="number" min="0" value={form.rent} onChange={e=>setForm({...form,rent:e.target.value})}/></Field><div className="form-actions"><button type="button" className="secondary" onClick={()=>setShow(false)}>Cancel</button><button className="primary">Save resident</button></div></form></Modal>}</>;
}
function Field({label,children}) { return <label className="field"><span>{label}</span>{children}</label>; }
function Modal({title,close,children}) { return <div className="modal-backdrop" onMouseDown={close}><div className="modal" onMouseDown={e=>e.stopPropagation()}><div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={close}><X/></button></div>{children}</div></div>; }

function Rooms({data,capacity}) {
  const allocated=new Set(data.residents.filter(r=>r.status==="Active"&&r.room).map(r=>`${r.room}-${r.bed}`));
  return <><PageHead eyebrow="ACCOMMODATION" title="Rooms & beds" desc="Monitor room capacity and current resident allocations."/><div className="stat-grid compact"><Stat icon={Building2} label="Configured rooms" value={data.rooms.length} sub="Sample room inventory"/><Stat icon={BedDouble} label="Bed capacity" value={capacity} sub="Hostel setting"/><Stat icon={DoorOpen} label="Assigned beds" value={allocated.size} sub="Based on active allocations"/></div><div className="room-grid">{data.rooms.map(room=><div className="panel room-card" key={room.id}><div className="room-top"><div className="room-symbol"><DoorOpen/></div><Status value="Active"/></div><h3>Room {room.id}</h3><p className="muted">Floor {room.floor} · {room.type}</p><div className="bed-list">{Array.from({length:room.beds},(_,i)=>{const bed=String.fromCharCode(65+i),used=allocated.has(`${room.id}-${bed}`);return <div className={`bed ${used?"used":""}`} key={bed}><BedDouble size={17}/><span>Bed {bed}</span><small>{used?"Occupied":"Available"}</small></div>})}</div><div className="room-foot"><span>Monthly rent</span><b>{money(room.rent)}</b></div></div>)}</div><p className="muted tiny">Room inventory shown here is starter sample data. Configure all actual rooms and bed counts before using occupancy figures operationally.</p></>;
}
function Payments({data,setData,notify}) {
  const [show,setShow]=useState(false);const [form,setForm]=useState({residentId:"",month:todayMonth,amount:"",method:"UPI"});
  const due=data.payments.reduce((s,p)=>s+Math.max(0,p.due-p.paid),0);
  function record(e){e.preventDefault();const resident=data.residents.find(r=>r.id===form.residentId);const amount=Number(form.amount);const existing=data.payments.find(p=>p.residentId===form.residentId&&p.month===form.month);if(existing){setData(d=>({...d,payments:d.payments.map(p=>p.id===existing.id?{...p,paid:p.paid+amount,date:new Date().toISOString().slice(0,10),method:form.method,status:p.paid+amount>=p.due?"Paid":"Partial"}:p)}));}else{setData(d=>({...d,payments:[{id:"P-"+Date.now(),residentId:resident.id,resident:resident.name,month:form.month,due:resident.rent,paid:amount,date:new Date().toISOString().slice(0,10),method:form.method,status:amount>=resident.rent?"Paid":"Partial"},...d.payments]}));}setShow(false);notify("Payment entry saved in local demo data. Verify actual receipt before using.");}
  return <><PageHead eyebrow="FINANCE" title="Rent & payments" desc="Track monthly dues, collections and payment status." action={<button className="primary" onClick={()=>setShow(true)}><Plus size={17}/> Record payment</button>}/><div className="stat-grid compact"><Stat icon={Wallet} label="Outstanding balance" value={money(due)} sub="Due less paid" tone="amber"/><Stat icon={TrendingUp} label="Collected this month" value={money(data.payments.filter(p=>p.month===todayMonth).reduce((s,p)=>s+p.paid,0))} sub="Recorded payments" tone="green"/><Stat icon={Users} label="Payment records" value={data.payments.length} sub="All billing periods"/></div><div className="panel"><div className="panel-head"><div><h3>Payment ledger</h3><p className="muted">Resident-wise monthly rent records</p></div><span className="soft-tag">INR · ₹</span></div><div className="table-wrap"><table><thead><tr><th>RESIDENT</th><th>MONTH</th><th>DUE</th><th>PAID</th><th>BALANCE</th><th>STATUS</th></tr></thead><tbody>{data.payments.map(p=><tr key={p.id}><td><b>{p.resident}</b><small>{p.id}</small></td><td>{p.month}</td><td>{money(p.due)}</td><td>{money(p.paid)}</td><td><b>{money(Math.max(0,p.due-p.paid))}</b></td><td><Status value={p.status}/></td></tr>)}</tbody></table></div></div>
  {show&&<Modal title="Record rent payment" close={()=>setShow(false)}><form className="form-grid" onSubmit={record}><Field label="Resident"><select required value={form.residentId} onChange={e=>setForm({...form,residentId:e.target.value})}><option value="">Choose resident</option>{data.residents.filter(r=>r.status==="Active").map(r=><option value={r.id} key={r.id}>{r.name} · {r.id}</option>)}</select></Field><Field label="Billing month"><input type="month" value={form.month} onChange={e=>setForm({...form,month:e.target.value})}/></Field><Field label="Amount received (₹)"><input required type="number" min="1" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></Field><Field label="Payment method"><select value={form.method} onChange={e=>setForm({...form,method:e.target.value})}><option>UPI</option><option>Cash</option><option>Bank transfer</option></select></Field><div className="form-actions"><button type="button" className="secondary" onClick={()=>setShow(false)}>Cancel</button><button className="primary">Save payment</button></div></form></Modal>}</>;
}
function Complaints({data,setData,notify,staff}) {
  function update(id,status){setData(d=>({...d,complaints:d.complaints.map(c=>c.id===id?{...c,status}:c)}));notify("Complaint status updated in demo data.");}
  return <><PageHead eyebrow="SERVICE DESK" title={staff?"Assigned complaints":"Complaints"} desc="Track resident issues from submission through resolution."/><div className="panel"><div className="panel-head"><div><h3>Complaint queue</h3><p className="muted">{data.complaints.length} total requests</p></div></div>{data.complaints.map(c=><div className="complaint-row" key={c.id}><div className="complaint-icon"><ClipboardList/></div><div className="complaint-main"><b>{c.category} · Room {c.room}</b><p>{c.message}</p><small>{c.id} · {c.resident} · {c.created}</small></div><div className="complaint-actions"><Status value={c.status}/><select value={c.status} onChange={e=>update(c.id,e.target.value)}><option>Open</option><option>In Progress</option><option>Resolved</option></select></div></div>)}</div></>;
}
function Food({data,setData,owner,notify}) {
 const [editing,setEditing]=useState(false);const [menu,setMenu]=useState(data.menu);
 function save(){setData(d=>({...d,menu}));setEditing(false);notify("Food menu updated in demo data.");}
 return <><PageHead eyebrow="DINING" title="Daily food menu" desc="Keep residents informed about meals." action={owner&&<button className="primary" onClick={()=>setEditing(!editing)}><Plus size={17}/> Edit menu</button>}/><div className="meal-grid">{[["Breakfast","sunrise",menu.breakfast],["Lunch","sun",menu.lunch],["Dinner","moon",menu.dinner]].map(([name,ic,val])=><div className="panel meal-card" key={name}><div className="meal-icon"><Utensils/></div><div className="eyebrow dark">{name.toUpperCase()}</div><h3>{val}</h3><p className="muted">Today's menu · BNR RATTAN</p></div>)}</div>{editing&&<div className="panel edit-menu"><Field label="Breakfast"><input value={menu.breakfast} onChange={e=>setMenu({...menu,breakfast:e.target.value})}/></Field><Field label="Lunch"><input value={menu.lunch} onChange={e=>setMenu({...menu,lunch:e.target.value})}/></Field><Field label="Dinner"><input value={menu.dinner} onChange={e=>setMenu({...menu,dinner:e.target.value})}/></Field><button className="primary" onClick={save}>Save menu</button></div>}</>;
}
function Announcements({data,setData,owner,notify}) {
 const [show,setShow]=useState(false);const [title,setTitle]=useState("");const [body,setBody]=useState("");
 function add(e){e.preventDefault();setData(d=>({...d,announcements:[{id:"A-"+Date.now(),title,body,date:new Date().toISOString().slice(0,10)},...d.announcements]}));setShow(false);setTitle("");setBody("");notify("Announcement published in demo app.");}
 return <><PageHead eyebrow="COMMUNICATION" title="Announcements" desc="Important updates for the hostel community." action={owner&&<button className="primary" onClick={()=>setShow(true)}><Plus size={17}/> New announcement</button>}/><div className="announcement-list">{data.announcements.map(a=><div className="panel announcement" key={a.id}><div className="announcement-icon"><Bell/></div><div><h3>{a.title}</h3><p>{a.body}</p><small>{a.date}</small></div></div>)}</div>{show&&<Modal title="Publish announcement" close={()=>setShow(false)}><form onSubmit={add} className="form-grid"><Field label="Title"><input required value={title} onChange={e=>setTitle(e.target.value)}/></Field><Field label="Message"><textarea required rows="4" value={body} onChange={e=>setBody(e.target.value)}/></Field><div className="form-actions"><button type="button" className="secondary" onClick={()=>setShow(false)}>Cancel</button><button className="primary">Publish</button></div></form></Modal>}</>;
}
function MyHome({resident,data}) {return <><PageHead eyebrow="RESIDENT PORTAL" title={`Welcome, ${resident?.name||"Resident"}`} desc="Your accommodation information at a glance."/><div className="stat-grid compact"><Stat icon={DoorOpen} label="Your room" value={resident?.room||"Unassigned"} sub={`Bed ${resident?.bed||"—"}`}/><Stat icon={Wallet} label="Monthly rent" value={money(resident?.rent)} sub={resident?.sharing||"Accommodation"}/><Stat icon={ShieldCheck} label="Account status" value={resident?.status||"Unknown"} sub="Resident profile" tone="green"/></div><div className="panel"><h3>Hostel information</h3><p className="muted">BNR RATTAN MEN'S HOSTEL · ADIBATLA</p><p>For urgent assistance, contact hostel management directly.</p></div></>}
function MyPayments({resident,data}) {const rows=data.payments.filter(p=>p.residentId===resident?.id);return <><PageHead eyebrow="RESIDENT PORTAL" title="My rent & payments" desc="Only your own payment records are shown."/><div className="panel"><div className="table-wrap"><table><thead><tr><th>MONTH</th><th>RENT DUE</th><th>PAID</th><th>BALANCE</th><th>STATUS</th></tr></thead><tbody>{rows.map(p=><tr key={p.id}><td>{p.month}</td><td>{money(p.due)}</td><td>{money(p.paid)}</td><td>{money(Math.max(0,p.due-p.paid))}</td><td><Status value={p.status}/></td></tr>)}</tbody></table></div>{!rows.length&&<p className="muted">No payment records found.</p>}</div></>}
function MyComplaints({resident,data,setData,notify}) {const [message,setMessage]=useState("");const [category,setCategory]=useState("Maintenance");function submit(e){e.preventDefault();setData(d=>({...d,complaints:[{id:"C-"+Date.now(),resident:resident.name,room:resident.room,category,message,status:"Open",created:new Date().toISOString().slice(0,10)},...d.complaints]}));setMessage("");notify("Your complaint has been recorded in demo data.");}const mine=data.complaints.filter(c=>c.resident===resident?.name);return <><PageHead eyebrow="RESIDENT PORTAL" title="My complaints" desc="Report an issue and track its progress."/><div className="panel"><form className="form-grid" onSubmit={submit}><Field label="Issue category"><select value={category} onChange={e=>setCategory(e.target.value)}><option>Water</option><option>Wi-Fi</option><option>Food</option><option>Housekeeping</option><option>Maintenance</option><option>Electricity</option><option>Other</option></select></Field><Field label="Describe your issue"><textarea rows="3" required value={message} onChange={e=>setMessage(e.target.value)} placeholder="Tell us what needs attention…"/></Field><button className="primary">Submit complaint <Send size={16}/></button></form></div><div className="panel"><h3>Your requests</h3>{mine.map(c=><div className="activity-row" key={c.id}><div><b>{c.category}</b><small>{c.message}</small></div><Status value={c.status}/></div>)}</div></>}
function Assistant({data,session,isOwner,myResident,notify}) {
 const [messages,setMessages]=useState([{from:"ai",text:session.role==="resident"?"నమస్కారం! I am your BNR RATTAN Hostel Assistant. You can ask about your room, rent, food menu or raise a complaint.":"Welcome to BNR RATTAN AI Hostel Manager. Ask about occupancy, pending rent, residents or complaints."}]);
 const [input,setInput]=useState("");
 function answer(q){
   const s=q.toLowerCase(); let a="";
   if(/food|menu|భోజనం|టిఫిన్/.test(s)) a=`Today's menu:\nBreakfast: ${data.menu.breakfast}\nLunch: ${data.menu.lunch}\nDinner: ${data.menu.dinner}`;
   else if(/room|bed|రూమ్/.test(s)) a=isOwner?`Configured rooms: ${data.rooms.length}. Active residents with assigned rooms: ${data.residents.filter(r=>r.room&&r.status==="Active").length}. Total configured hostel capacity: 100 beds. Please verify the room inventory before relying on vacancy figures.`:`Your room is ${myResident?.room||"not yet assigned"}, bed ${myResident?.bed||"—"}.`;
   else if(/rent|payment|పేమెంట్|రెంట్/.test(s)) {
     if(isOwner){const due=data.payments.reduce((v,p)=>v+Math.max(0,p.due-p.paid),0);a=`Recorded outstanding rent balance: ${money(due)} across ${data.payments.length} payment records. This is based on the current app data.`;}
     else {const rows=data.payments.filter(p=>p.residentId===myResident?.id);const due=rows.reduce((v,p)=>v+Math.max(0,p.due-p.paid),0);a=`Your recorded outstanding balance is ${money(due)}. For a payment you have just made, please ask management to verify it; I cannot independently confirm bank or UPI settlement.`;}
   }
   else if(/complaint|issue|problem|సమస్య/.test(s)) a=isOwner?`There are ${data.complaints.filter(c=>c.status!=="Resolved").length} unresolved complaints in the current records. Open the Complaints module to review and update them.`:"You can submit a complaint in the My complaints section. For urgent safety or utility issues, contact hostel management directly.";
   else if(/occupancy|vacan|beds|రిపోర్ట్/.test(s)&&isOwner) a=`There are ${data.residents.filter(r=>r.status==="Active"&&r.room).length} active resident records with assigned rooms. The hostel capacity setting is 100 beds.`;
   else if(/hello|hi|నమస్కారం/.test(s)) a="Hello! నమస్కారం. How can I help you with BNR RATTAN Hostel?";
   else a=isOwner?"I can help with occupancy, residents, rent, complaints and food menu. This prototype uses local sample data; live AI and database actions need configuration.":"I can help with your room, rent, food menu and complaints. This prototype uses sample data; please contact management for official confirmations.";
   return a;
 }
 function send(e){e.preventDefault();if(!input.trim())return;const q=input.trim();setMessages(m=>[...m,{from:"user",text:q},{from:"ai",text:answer(q)}]);setInput("");}
 return <><PageHead eyebrow="BNR AI HOSTEL MANAGER" title="Your AI assistant" desc="Ask in English or Telugu. Answers are limited to your role."/><div className="chat-shell"><div className="chat-head"><div className="ai-avatar"><Bot/></div><div><b>BNR RATTAN AI</b><small><span className="live-dot"/> Online · Prototype assistant</small></div><span className="soft-tag">EN / తెలుగు</span></div><div className="chat-messages">{messages.map((m,i)=><div className={`chat-line ${m.from}`} key={i}>{m.from==="ai"&&<div className="ai-mini"><Bot size={16}/></div>}<div className="bubble">{m.text}</div></div>)}</div><div className="suggestions">{(isOwner?["Show pending rent","Give occupancy report","Show complaints","Today's food menu"]:["What is my room number?","Show my rent","Today's food menu","How do I raise a complaint?"]).map(s=><button key={s} onClick={()=>{setMessages(m=>[...m,{from:"user",text:s},{from:"ai",text:answer(s)}]);}}>{s}</button>)}</div><form className="chat-input" onSubmit={send}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask your hostel assistant…"/><button className="send-btn"><Send size={18}/></button></form><p className="chat-disclaimer">Prototype assistant · Not connected to a live AI model or production database.</p></div></>;
}

createRoot(document.getElementById("root")).render(<App/>);
