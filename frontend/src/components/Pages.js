import React, { useEffect, useState } from "react";
import axios from "axios";

export const NAV = ["Dashboard", "Batches", "New Batch", "Barcode Labels", "Admin", "Audit Trail"];
const nice = (s) => (s || "draft").replace(/_/g, " ");

export function TopBar({ page, onGo }) {
  return (
    <header className="topbar">
      <div className="brand"><b>H</b><div>Horiaki<small>QUALITY • LABEL SYSTEM</small></div></div>
      <nav>{NAV.map((n) => (
        <button key={n} className={page === n ? "on" : ""} onClick={() => onGo(n)}>{n}</button>
      ))}</nav>
    </header>
  );
}

function Title({ text, sub, onNew }) {
  return (
    <div className="title-row">
      <div><h1>{text}</h1><p>{sub}</p></div>
      {onNew && <button onClick={onNew}>+ Create New Batch</button>}
    </div>
  );
}

function Table({ rows, onOpen, onClone, onDelete }) {
  return (
    <div className="card scroll">
      <table className="grid-table">
        <thead><tr>{["Batch No", "Customer", "Product", "PO & Line", "Material No", "Quantity", "Status", "Actions"]
          .map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td><b>{r.batch_no || "-"}</b></td><td>{r.client_name || r.company}</td><td>{r.material_desc}</td>
              <td>{r.po} / {r.line_no}</td><td>{r.material_no}</td><td>{r.quantity}</td>
              <td><span className={`pill ${r.status}`}>{nice(r.status)}</span></td>
              <td>
                <button className="secondary small" onClick={() => onOpen(r)}>View</button>{" "}
                {onClone && <button className="secondary small" onClick={() => onClone(r)}>New Month Copy</button>}{" "}
                {onDelete && <button className="danger small" onClick={() => window.confirm("Delete this batch?") && onDelete(r.id)}>Delete</button>}
              </td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan="8">No batches to show.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export function Dashboard({ labels, onOpen, onNew }) {
  const count = (...s) => labels.filter((l) => s.includes(l.status)).length;
  const cards = [["Total Batches", labels.length], ["Draft Batches", count("draft")],
    ["CoA / CoC Generated", count("generated", "sent")], ["Barcode Labels Ready", count("acknowledged", "label_generated")],
    ["Labels Printed", count("printed")]];
  return (
    <>
      <Title text="Quality Assurance Dashboard" sub="Batch lifecycle, CoA/CoC generation and barcode labels" onNew={onNew} />
      <div className="stats">{cards.map(([k, v]) => <div className="card stat" key={k}><small>{k}</small><b>{v}</b></div>)}</div>
      <h2>Recent Production Batches</h2>
      <Table rows={labels.slice(0, 8)} onOpen={onOpen} />
    </>
  );
}

export function Batches({ labels, onOpen, onClone, onNew, onDelete, labelsOnly }) {
  const [q, setQ] = useState("");
  const [st, setSt] = useState("");
  const rows = labels.filter((l) =>
    (!labelsOnly || ["acknowledged", "label_generated", "printed"].includes(l.status)) &&
    (!st || l.status === st) &&
    `${l.batch_no} ${l.po} ${l.material_no} ${l.client_name}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <Title text={labelsOnly ? "Barcode Labels" : "Production Batches & Quality Documents"}
        sub={labelsOnly ? "Approved batches, ready to label or print" : "Search and manage batches and documents"} onNew={onNew} />
      <div className="card filters">
        <input placeholder="Search batch, PO, material, customer" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={st} onChange={(e) => setSt(e.target.value)}>
          <option value="">All Statuses</option>
          {["draft", "generated", "sent", "acknowledged", "label_generated", "printed", "revision_required"]
            .map((s) => <option key={s} value={s}>{nice(s)}</option>)}
        </select>
      </div>
      <Table rows={rows} onOpen={onOpen} onClone={onClone} onDelete={onDelete} />
    </>
  );
}

export function AuditTrail() {
  const [rows, setRows] = useState([]);
  useEffect(() => { axios.get("/api/audit").then((r) => setRows(r.data)).catch(() => {}); }, []);
  return (
    <>
      <Title text="Audit Trail" sub="Latest 200 changes to batches" />
      <div className="card scroll"><table className="grid-table">
        <thead><tr><th>Time</th><th>Action</th><th>Batch</th><th>Status after</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}><td>{new Date(r.at).toLocaleString("en-GB")}</td><td>{r.action}</td>
            <td>{r.batch}</td><td>{nice(r.status)}</td></tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
