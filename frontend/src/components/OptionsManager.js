import React, { useState } from "react";
import { FIELDS } from "../fields";
import { addOption, deleteOption } from "../api";

const COMBO_FIELDS = FIELDS.filter((f) => f.type === "combo");

export default function OptionsManager({ options, onOptionsChanged }) {
  const [open, setOpen] = useState(false);
  const [activeField, setActiveField] = useState(COMBO_FIELDS[0]?.id || "");
  const [newValue, setNewValue] = useState("");
  const [busy, setBusy] = useState(false);

  const handleAdd = async () => {
    if (!newValue.trim()) return;
    setBusy(true);
    try {
      await addOption(activeField, newValue.trim());
      setNewValue("");
      onOptionsChanged();
    } catch (err) {
      alert("Could not add option: " + (err.response?.data?.error || err.message));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    setBusy(true);
    try {
      await deleteOption(id);
      onOptionsChanged();
    } catch (err) {
      alert("Could not delete option: " + (err.response?.data?.error || err.message));
    } finally {
      setBusy(false);
    }
  };

  const activeFieldLabel = COMBO_FIELDS.find((f) => f.id === activeField)?.label || "";
  const currentChoices = options[activeField] || [];

  return (
    <div className="card">
      <h2 onClick={() => setOpen(!open)} style={{ cursor: "pointer" }}>
        Manage Dropdown Options {open ? "▲" : "▼"}
      </h2>
      {open && (
        <div>
          <select
            value={activeField}
            onChange={(e) => setActiveField(e.target.value)}
            style={{ width: "100%", padding: "6px 8px", marginBottom: "10px", borderRadius: "4px", border: "1px solid var(--line)" }}
          >
            {COMBO_FIELDS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label.replace(/^\d+\.\s*/, "")}
              </option>
            ))}
          </select>

          <ul className="saved-list">
            {currentChoices.length === 0 && (
              <li style={{ color: "var(--muted)", fontSize: "12px" }}>No options yet for {activeFieldLabel}.</li>
            )}
            {currentChoices.map((o) => (
              <li key={o.id}>
                <span>{o.value}</span>
                <button className="danger small" disabled={busy} onClick={() => handleDelete(o.id)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>

          <div className="btnrow" style={{ marginTop: "10px" }}>
            <input
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              placeholder={`New value for ${activeFieldLabel.replace(/^\d+\.\s*/, "")}`}
              style={{ flex: 2, padding: "6px 8px", borderRadius: "4px", border: "1px solid var(--line)" }}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            />
            <button disabled={busy} onClick={handleAdd}>
              Add
            </button>
          </div>
          <div className="note">
            Changes here update every dropdown across the app immediately — no code editing needed.
          </div>
        </div>
      )}
    </div>
  );
}
