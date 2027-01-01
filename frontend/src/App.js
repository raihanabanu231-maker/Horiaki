import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import html2canvas from "html2canvas";
import LabelForm from "./components/LabelForm";
import LabelPreview from "./components/LabelPreview";
import { TopBar, Dashboard, Batches, AuditTrail } from "./components/Pages";
import OptionsManager from "./components/OptionsManager";
import TestResults from "./components/TestResults";
import ClientTemplates from "./components/ClientTemplates";
import LabelPrint from "./components/LabelPrint";
import { printCertificate, certificateHtml, modelCertificateHtml, printModelCertificate } from "./certificate";
import { packingSlipHtml, printPackingSlip } from "./packingSlip";
import { DEFAULT_FORM, COMBO_FIELD_IDS } from "./fields";
import { templatesForProduct } from "./products";
import { autoValue } from "./autofill";
import { getLabels, createLabel, updateLabel, deleteLabel, getOptions, addOption, setLabelStatus } from "./api";

export default function App() {
  const [formData, setFormData] = useState(DEFAULT_FORM);
  const [labels, setLabels] = useState([]);
  const [options, setOptions] = useState({});
  const [currentId, setCurrentId] = useState(null);
  const [status, setStatus] = useState("");
  const labelRef = useRef(null);
  const [page, setPage] = useState("Dashboard");
  const [saved, setSaved] = useState(null); // the record as stored in the database
  const [approver, setApprover] = useState("");

  // Unsaved edits lock the certificates and the label.
  const dirty =
    !saved ||
    Object.keys(DEFAULT_FORM).some((k) => JSON.stringify(formData[k]) !== JSON.stringify(saved[k]));
  const stage = dirty ? "unsaved" : saved.status;
  const splits = (!dirty && saved.splits) || [];
  const labelled = ["acknowledged", "label_generated", "printed"].includes(stage);
  const [tab, setTab] = useState("COC");
  const [certTab, setCertTab] = useState("COC");
  const [box, setBox] = useState({ to: "", po_date: "", invoice_no: "", invoice_date: "", ship: "", carton: "01 of 01" });
  const [modelTpls, setModelTpls] = useState({ COC: null, COA: null });
  const [tplValues, setTplValues] = useState({ COC: {}, COA: {} });
  const prodTpls = templatesForProduct(formData);
  const cocName = prodTpls?.COC;
  const coaName = prodTpls?.COA;

  useEffect(() => {
    let alive = true;
    if (!cocName || !coaName) {
      setModelTpls({ COC: null, COA: null });
      return;
    }
    setTplValues({ COC: {}, COA: {} });
    Promise.all([
      axios.get(`/api/templates/${encodeURIComponent(cocName)}/preview`),
      axios.get(`/api/templates/${encodeURIComponent(coaName)}/preview`),
    ])
      .then(([coc, coa]) => {
        if (alive) setModelTpls({ COC: { name: cocName, ...coc.data }, COA: { name: coaName, ...coa.data } });
      })
      .catch(() => {
        if (alive) setModelTpls({ COC: null, COA: null });
      });
    return () => { alive = false; };
  }, [cocName, coaName]);

  const tplVal = (t, f) => tplValues[t]?.[f.id] ?? autoValue(f.label, formData, saved);
  const resolvedTplMap = (t) =>
    Object.fromEntries((modelTpls[t]?.fields || []).map((f) => [f.id, tplVal(t, f)]));

  const run = async (call, message) => {
    try {
      const res = await call();
      setSaved(res.data);
      setFormData(res.data);
      setStatus(message);
      refreshLabels();
    } catch (err) {
      setStatus("Failed: " + (err.response?.data?.error || err.message));
    }
  };
  const move = (next) =>
    run(() => setLabelStatus(currentId, { status: next, approved_by: approver }), `Status: ${next}`);

  const refreshLabels = async () => {
    try {
      const res = await getLabels();
      setLabels(res.data);
    } catch (err) {
      console.error("Could not load saved labels:", err.message);
    }
  };

  const refreshOptions = async () => {
    try {
      const res = await getOptions();
      setOptions(res.data);
    } catch (err) {
      console.error("Could not load dropdown options:", err.message);
    }
  };

  useEffect(() => {
    refreshLabels();
    refreshOptions();
  }, []);

  // If the user typed a brand-new value into a dropdown field, save it as an
  // option automatically so it shows up in that dropdown next time.
  const persistNewComboValues = async () => {
    const additions = [];
    for (const fieldId of COMBO_FIELD_IDS) {
      const typedValue = (formData[fieldId] || "").trim();
      if (!typedValue) continue;
      const existing = (options[fieldId] || []).map((o) => o.value);
      if (!existing.includes(typedValue)) {
        additions.push(addOption(fieldId, typedValue));
      }
    }
    if (additions.length) {
      await Promise.all(additions);
      refreshOptions();
    }
  };

  const handleSave = async () => {
    try {
      await persistNewComboValues();
      const res = currentId ? await updateLabel(currentId, formData) : await createLabel(formData);
      let record = res.data;
      setCurrentId(record.id);
      if ((record.test_results || []).length) {
        record = (await setLabelStatus(record.id, { status: "generated" })).data;
        setStatus("Saved. CoC and CoA generated.");
      } else {
        setStatus("Saved. Choose a product to add test results, then save again.");
      }
      setSaved(record);
      setFormData(record);
      refreshLabels();
    } catch (err) {
      setStatus("Save failed: " + (err.response?.data?.error || err.message));
    }
  };

  const handleNew = () => {
    setFormData(DEFAULT_FORM);
    setCurrentId(null);
    setSaved(null);
    setApprover("");
    setStatus("");
  };

  const handleLoad = (label) => {
    setFormData(label);
    setCurrentId(label.id);
    setSaved(label);
    setApprover(label.approved_by || "");
    setStatus(`Loaded PO ${label.po}.`);
  };

  const handleDelete = async (id) => {
    try {
      await deleteLabel(id);
      if (id === currentId) handleNew();
      refreshLabels();
    } catch (err) {
      setStatus("Delete failed: " + (err.response?.data?.error || err.message));
    }
  };

  const handlePrint = () => {
    if (!labelRef.current) return;

    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) {
      alert("Please allow pop-ups for this site so the print window can open.");
      return;
    }

    const labelHTML = labelRef.current.outerHTML;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>PO Barcode Label - ${formData.po || "label"}</title>
          <style>
            * { box-sizing: border-box; }
            body {
              margin: 0;
              padding: 24px;
              font-family: 'Segoe UI', Arial, sans-serif;
              background: #fff;
            }
            .label{
              background:#fff;
              width:820px;
              max-width:100%;
              border:1px solid #333;
              border-radius:10px;
              padding:18px 22px 14px 22px;
            }
            .label .title{
              text-align:center;
              font-size:26px;
              font-weight:700;
              font-family:Georgia,'Times New Roman',serif;
              margin:2px 0 8px 0;
              border-bottom:2px solid #222;
              padding-bottom:8px;
            }
            .label .manu{
              text-align:center;
              font-size:18px;
              font-family:Georgia,'Times New Roman',serif;
              border-bottom:2px solid #222;
              padding-bottom:8px;
              margin-bottom:0;
            }
            .grid{
              display:grid;
              border-left:1px solid #222;
              border-top:1px solid #222;
            }
            .cell{
              border-right:1px solid #222;
              border-bottom:1px solid #222;
              padding:8px 10px 10px 10px;
              text-align:center;
              min-width:0;
            }
            .cell .flabel{
              font-family:Georgia,'Times New Roman',serif;
              font-size:11px;
              font-weight:700;
              text-align:left;
              margin-bottom:6px;
              white-space:normal;
              line-height:1.2;
            }
            .cell svg{
              max-width:100%;
              height:auto;
              display:block;
              margin:0 auto;
            }
            .row1{grid-template-columns: 1.4fr 1.6fr 1fr 1fr;}
            .row2{grid-template-columns: 1.8fr 1.8fr;}
            .row3{grid-template-columns: 1.3fr 1.3fr 1fr;}
            .row4{grid-template-columns: 1fr 1fr 1.6fr;}
            .row5{grid-template-columns: 1fr 1fr 1fr;}
            .bps-row1{grid-template-columns: 1.3fr 1.8fr 0.8fr;}
            .bps-row2{grid-template-columns: 2fr 1fr;}
            .bps-row3{grid-template-columns: 2fr 1fr;}
            .bps-row4{grid-template-columns: 1.2fr 1fr 1fr;}
          </style>
        </head>
        <body>
          ${labelHTML}
        </body>
      </html>
    `);
    printWindow.document.close();

    printWindow.onload = () => {
      printWindow.focus();
      printWindow.print();
    };
  };

  const handleDownloadPng = () => {
    if (!labelRef.current) return;
    html2canvas(labelRef.current, { backgroundColor: "#ffffff", scale: 2 }).then((canvas) => {
      const link = document.createElement("a");
      link.download = `${formData.po || "po_barcode_label"}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    });
  };

  const open = (record) => { handleLoad(record); setPage("New Batch"); };
  const cloneForNewMonth = (record) => {
    const now = new Date();
    const ddmmyyyy = `${String(now.getDate()).padStart(2, "0")}${String(now.getMonth() + 1).padStart(2, "0")}${now.getFullYear()}`;
    const suffix = (record.batch_no || "").split("-")[1] || (/FFKM/i.test(record.standard || record.material_desc) ? "PF" : "F");
    setFormData({
      ...record,
      batch_no: `${ddmmyyyy}-${suffix}`,
      test_results: (record.test_results || []).map((t) => ({ ...t, result: "" })),
    });
    setCurrentId(null);
    setSaved(null);
    setApprover("");
    setStatus("Cloned for new monthly batch — enter the new Batch No & Observed test values, then save.");
    setPage("New Batch");
  };
  const go = (next) => { if (next === "New Batch") handleNew(); setPage(next); window.scrollTo(0, 0); };

  return (
    <div>
      <TopBar page={page} onGo={go} />
      <main>
      {page === "Dashboard" && <Dashboard labels={labels} onOpen={open} onNew={() => go("New Batch")} />}
      {(page === "Batches" || page === "Barcode Labels") && (
        <Batches key={page} labels={labels} onOpen={open} onClone={cloneForNewMonth} onNew={() => go("New Batch")}
          onDelete={handleDelete} labelsOnly={page === "Barcode Labels"} />
      )}
      {page === "Admin" && <><h1>Administration</h1><OptionsManager options={options} onOptionsChanged={refreshOptions} /></>}
      {page === "Audit Trail" && <AuditTrail />}
      {page === "New Batch" && (<>
      <h1>{currentId ? `Batch ${formData.batch_no || "#" + currentId}` : "New Batch Quality Document Entry"}</h1>
      <div className="stepper">
        <div className={`step ${!dirty && prodTpls ? "done" : "active"}`}>
          <b>1. Product &amp; Yellow Fields</b>
          Choose product, fill order data &amp; yellow Observed/CoC/CoA fields
        </div>
        <div className={`step ${["generated", "sent", "acknowledged", "label_generated", "printed"].includes(stage) ? "done" : prodTpls ? "active" : ""}`}>
          <b>2. Save &amp; Download CoC / CoA</b>
          Click "Save &amp; Generate CoC / CoA" to unlock downloads
        </div>
        <div className={`step ${labelled ? "done" : ["generated", "sent"].includes(stage) ? "active" : ""}`}>
          <b>3. Admin Approve &amp; Print Labels</b>
          Enter Admin name &amp; approve to unlock Barcode Labels
        </div>
      </div>
      <div className="layout">
        <div>
          <LabelForm formData={formData} onChange={setFormData} options={options} />
          <TestResults rows={formData.test_results || []}
            onChange={(test_results) => setFormData({ ...formData, test_results })} />
          <ClientTemplates
            type={certTab}
            onTypeChange={(t) => { setCertTab(t); if (tab !== "Label") setTab(t); }}
            modelTpl={modelTpls[certTab]}
            getValue={(f) => tplVal(certTab, f)}
            onValueChange={(id, val) => setTplValues({ ...tplValues, [certTab]: { ...tplValues[certTab], [id]: val } })}
            hasProduct={Boolean(prodTpls)}
          />
          <div className="btnrow">
            <button onClick={handleSave} disabled={!dirty && stage !== "draft"}>Save &amp; Generate CoC / CoA</button>
            <button className="secondary" onClick={handleNew}>
              New
            </button>
          </div>
          <div className="card">
            <h2>Certificates &amp; Packing Slip</h2>
            <div className="btnrow">
              {["COC", "COA"].map((t) => (
                <button key={t} disabled={["unsaved", "draft"].includes(stage)}
                  onClick={() => modelTpls[t]
                    ? printModelCertificate(`${t} ${formData.batch_no || ""}`, modelTpls[t].html, modelTpls[t].fields, resolvedTplMap(t), { type: t, record: saved })
                    : printCertificate(t, saved)}>Download {t}</button>
              ))}
              <button className="secondary" disabled={!formData.po && !formData.material_no}
                onClick={() => printPackingSlip(formData, box)}>Download Packing Slip</button>
            </div>
            <h2>Admin Approval</h2>
            {labelled || stage === "acknowledged" ? (
              <p>Approved by <b>{saved.approved_by}</b>. Labels are ready below.</p>
            ) : (
              <>
                <input style={{ width: "100%", boxSizing: "border-box" }} placeholder="Admin name"
                  value={approver} onChange={(e) => setApprover(e.target.value)} />
                <div className="btnrow">
                  <button disabled={!["generated", "sent"].includes(stage) || !approver.trim()}
                    onClick={() => move("acknowledged")}>Approve &amp; Generate Labels</button>
                </div>
              </>
            )}
          </div>
          {status && <div className="status">{status}</div>}
          <LabelPrint form={formData} ready={["acknowledged", "label_generated", "printed"].includes(stage)} box={box} onBoxChange={setBox} />
        </div>

        <div>
          <div id="labelWrap">
            <div className="btnrow">
              {["COC", "COA", "Packing Slip", "Label"].map((t) => (
                <button key={t} className={tab === t ? "" : "secondary"}
                  onClick={() => { setTab(t); if (t === "COC" || t === "COA") setCertTab(t); }}>{t}</button>
              ))}
            </div>
            {(tab === "COC" || tab === "COA") && (
              <iframe title="Certificate preview" style={{ width: "100%", height: 900, background: "#fff" }}
                srcDoc={modelTpls[tab]
                  ? modelCertificateHtml(modelTpls[tab].html, modelTpls[tab].fields, resolvedTplMap(tab), { forPrint: false, form: formData, saved, type: tab })
                  : certificateHtml(tab, { ...formData, id: currentId, status: saved?.status })} />
            )}
            {tab === "Packing Slip" && (
              <iframe title="Packing slip preview" style={{ width: "100%", height: 560, background: "#fff" }}
                srcDoc={packingSlipHtml(formData, box, { forPrint: false })} />
            )}
            {tab === "Label" && !labelled && <p className="note">The barcode label appears after admin approval.</p>}
            {labelled && (
              <div style={{ display: tab === "Label" ? "block" : "none" }}>
                <div className="btnrow" style={{ marginBottom: 10 }}>
                  <button onClick={handlePrint}>Print Barcode Label</button>
                  <button className="secondary" onClick={handleDownloadPng}>Download Label PNG</button>
                </div>
                <LabelPreview ref={labelRef} formData={{ ...formData, quantity: String(splits[splits.length - 1] || formData.quantity) }} />
              </div>
            )}
          </div>
        </div>
      </div>
      </>)}
      </main>
    </div>
  );
}
