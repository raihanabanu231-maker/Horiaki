import React from "react";
import { FIELDS } from "../fields";
import { PRODUCTS, LOCKED, findProduct, applyProduct } from "../products";

// Column A = field.label (fixed). Column B = editable input bound to formData[field.id].
// `options` = { field_id: [{id, value}, ...] } fetched from the database (see App.js).
// Fields start empty — `placeholder` is only a light gray example, never the real value.
export default function LabelForm({ formData, onChange, options }) {
  const handleChange = (id) => (e) => {
    onChange({ ...formData, [id]: e.target.value });
  };

  const product = findProduct(formData);
  const locked = (id) => Boolean(product) && LOCKED.includes(id);

  const renderInput = (f) => {
    if (f.type === "combo") {
      const choices = options[f.id] || [];
      return (
        <>
          <input
            list={`dl_${f.id}`}
            autoComplete="off"
            value={formData[f.id] || ""}
            onChange={handleChange(f.id)} readOnly={locked(f.id)}
            placeholder={f.placeholder}
          />
          <datalist id={`dl_${f.id}`}>
            {choices.map((o) => (
              <option key={o.id} value={o.value} />
            ))}
          </datalist>
        </>
      );
    }
    if (f.type === "date") {
      return <input type="date" value={formData[f.id] || ""} onChange={handleChange(f.id)} readOnly={locked(f.id)} />;
    }
    return (
      <input
        value={formData[f.id] || ""}
        onChange={handleChange(f.id)} readOnly={locked(f.id)}
        placeholder={f.placeholder}
      />
    );
  };

  const tagFor = (f) => {
    if (f.type === "combo") return <span className="tag">Select or type — new values are saved automatically</span>;
    if (f.type === "date") return <span className="tag">Date picker</span>;
    if (f.id === "line_no") return <span className="tag">Auto-padded to 5 digits</span>;
    return null;
  };

  return (
    <div className="card formcard">
      <h2>Choose Product</h2>
      <select value={product?.name || ""} onChange={(e) => onChange(applyProduct(formData, e.target.value))}>
        <option value="">Select a product to fill the fixed details</option>
        {PRODUCTS.map((p) => <option key={p.name}>{p.name}</option>)}
      </select>
      <p className="note">Grey fields are fixed by the client. Type only the order details and observed test values.</p>

      <h2>Header</h2>
      <table className="formtable header-fields">
        <tbody>
          <tr>
            <td className="label">Company Title</td>
            <td>
              <input value={formData.company || ""} onChange={handleChange("company")} />
            </td>
          </tr>
          <tr>
            <td className="label">Manufacturer</td>
            <td>
              <input
                value={formData.manufacturer || ""}
                onChange={handleChange("manufacturer")} readOnly={locked("manufacturer")}
                placeholder="e.g. Horiaki India Pvt Ltd"
              />
            </td>
          </tr>
        </tbody>
      </table>

      <table className="formtable header-fields">
        <tbody>
          <tr>
            <td className="label">Client Name</td>
            <td>
              <input value={formData.client_name || ""} onChange={handleChange("client_name")} />
            </td>
          </tr>
        </tbody>
      </table>

      <h2>Label Data</h2>
      <table className="formtable">
        <tbody>
          {FIELDS.map((f) => (
            <tr key={f.id}>
              <td className="label">
                {f.label}
                {tagFor(f)}
              </td>
              <td>{renderInput(f)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
