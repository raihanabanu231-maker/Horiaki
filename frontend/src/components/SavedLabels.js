import React from "react";

export default function SavedLabels({ labels, onLoad, onDelete }) {
  if (!labels.length) {
    return (
      <div className="card">
        <h2>Saved Labels</h2>
        <p className="note">Nothing saved yet. Fill the form and click "Save to Database".</p>
      </div>
    );
  }

  return (
    <div className="card">
      <h2>Saved Labels ({labels.length})</h2>
      <ul className="saved-list">
        {labels.map((l) => (
          <li key={l.id}>
            <div className="saved-main">
              <strong>{l.po || "(no PO number)"}</strong>
              <span className="saved-sub">{l.material_desc}</span>
            </div>
            <div className="saved-actions">
              <button className="secondary small" onClick={() => onLoad(l)}>
                Load
              </button>
              <button className="danger small" onClick={() => onDelete(l.id)}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
