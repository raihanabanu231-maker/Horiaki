import React from "react";

export default function TestResults({ rows, onChange }) {
  const edit = (i, key, value) =>
    onChange(rows.map((r, n) => (n === i ? { ...r, [key]: value } : r)));

  return (
    <div className="card">
      <h2>Test Results (for CoA / CoC)</h2>
      {rows.length === 0 ? (
        <p className="note">Select a product above to load its prefilled test specifications, or click "Add test".</p>
      ) : (
        <div className="scroll">
          <table className="grid-table test-table">
            <thead>
              <tr>
                <th>Property</th>
                <th>Unit</th>
                <th>Spec</th>
                <th>Test Method</th>
                <th>Observed (Fill)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>
                    {r.fixed ? (
                      <b>{r.test}</b>
                    ) : (
                      <input placeholder="Property" value={r.test || ""} onChange={(e) => edit(i, "test", e.target.value)} />
                    )}
                  </td>
                  <td>
                    {r.fixed ? (
                      r.unit || "-"
                    ) : (
                      <input placeholder="Unit" value={r.unit || ""} onChange={(e) => edit(i, "unit", e.target.value)} />
                    )}
                  </td>
                  <td>
                    {r.fixed ? (
                      r.spec || "-"
                    ) : (
                      <input placeholder="Spec" value={r.spec || ""} onChange={(e) => edit(i, "spec", e.target.value)} />
                    )}
                  </td>
                  <td>
                    {r.fixed ? (
                      r.method || "-"
                    ) : (
                      <input placeholder="Method" value={r.method || ""} onChange={(e) => edit(i, "method", e.target.value)} />
                    )}
                  </td>
                  <td>
                    <input
                      className="yellow-input"
                      placeholder="Enter observed"
                      value={r.result || ""}
                      onChange={(e) => edit(i, "result", e.target.value)}
                    />
                  </td>
                  <td>
                    {!r.fixed && (
                      <button className="danger small" onClick={() => onChange(rows.filter((_, n) => n !== i))}>
                        X
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="btnrow">
        <button className="secondary small" onClick={() => onChange([...rows, {}])}>
          Add custom test
        </button>
      </div>
    </div>
  );
}
