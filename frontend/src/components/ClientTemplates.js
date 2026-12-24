import React from "react";
import axios from "axios";

export default function ClientTemplates({ type, onTypeChange, modelTpl, getValue, onValueChange, hasProduct }) {
  if (!hasProduct) {
    return (
      <div className="card">
        <h2>Model Certificate Yellow Fields (CoC / CoA)</h2>
        <p className="note">Select a product at the top to load its Model CoC &amp; CoA templates and yellow-highlighted fields.</p>
      </div>
    );
  }

  const fields = modelTpl?.fields || [];
  const complete = fields.length > 0 && fields.every((f) => String(getValue(f)).trim());

  const downloadOffice = async () => {
    if (!modelTpl?.name) return;
    const url = `/api/templates/${encodeURIComponent(modelTpl.name)}`;
    const values = Object.fromEntries(fields.map((f) => [f.id, getValue(f)]));
    const res = await axios.post(url, { values }, { responseType: "blob" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(res.data);
    a.download = modelTpl.name;
    a.click();
  };

  return (
    <div className="card">
      <div className="title-row">
        <h2>Model {type} — Yellow Fields</h2>
        <div className="btnrow" style={{ margin: 0 }}>
          {["COC", "COA"].map((t) => (
            <button key={t} className={`small ${type === t ? "" : "secondary"}`} onClick={() => onTypeChange(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <p className="note" style={{ marginTop: 2 }}>
        Template: <b>{modelTpl?.name || "Loading..."}</b> — Only yellow-highlighted boxes need to be filled; all other boxes are prefilled.
      </p>
      <div className="yellow-fields-grid">
        {fields.map((f) => (
          <div className="yellow-field-item" key={f.id}>
            <label>{f.label || f.id}</label>
            <input
              className="yellow-input"
              placeholder={`Sample: ${f.old}`}
              value={getValue(f)}
              onChange={(e) => onValueChange(f.id, e.target.value)}
            />
          </div>
        ))}
      </div>
      <div className="btnrow">
        <button className="secondary" disabled={!complete} onClick={downloadOffice}>
          Download Filled {type} ({modelTpl?.name?.endsWith(".docx") ? ".docx" : ".xlsx"})
        </button>
      </div>
    </div>
  );
}
