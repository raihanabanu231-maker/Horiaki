import React, { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";
import { FIELDS, displayValueFor } from "../fields";

function Barcode({ value }) {
  const svgRef = useRef(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    if (!value || !value.trim()) {
      svg.style.display = "none";
      return;
    }
    svg.style.display = "block";
    try {
      JsBarcode(svg, value, {
        format: "CODE128",
        lineColor: "#111",
        width: 1.5,
        height: 38,
        displayValue: true,
        fontSize: 12,
        fontOptions: "bold",
        font: "Arial",
        margin: 0,
        textMargin: 3,
      });
    } catch (e) {
      svg.style.display = "none";
    }
  }, [value]);

  return <svg ref={svgRef}></svg>;
}

function fieldById(id) {
  return FIELDS.find((f) => f.id === id);
}

function Cell({ label, id, formData }) {
  const field = fieldById(id);
  const value = displayValueFor(field, formData[id]);
  return (
    <div className="cell">
      <div className="flabel">{label}</div>
      <Barcode value={value} />
    </div>
  );
}

const LabelPreview = React.forwardRef(({ formData }, ref) => {
  const isBps = String(formData.standard || "").startsWith("BPS");

  return (
    <div className="label" ref={ref}>
      <div className="title">{formData.company || "Company Name"}</div>
      <div className="manu">
        {formData.manufacturer ? `Manufacturer:  ${formData.manufacturer}` : "Manufacturer:"}
      </div>

      {isBps ? (
        <>
          <div className="grid bps-row1">
            <Cell label="Purchase Order number :" id="po" formData={formData} />
            <Cell label="Material number :" id="material_no" formData={formData} />
            <Cell label="Line No:" id="line_no" formData={formData} />
          </div>
          <div className="grid bps-row2">
            <Cell label="Material Description :" id="material_desc" formData={formData} />
            <Cell label="Compound Code:" id="compound_code" formData={formData} />
          </div>
          <div className="grid bps-row3">
            <Cell label="BH Standard" id="standard" formData={formData} />
            <Cell label="Quantity:" id="quantity" formData={formData} />
          </div>
          <div className="grid bps-row4">
            <Cell label="Batch number:" id="batch_no" formData={formData} />
            <Cell label="Cure date :" id="cure_date" formData={formData} />
            <Cell label="Expiry date :" id="expiry_date" formData={formData} />
          </div>
        </>
      ) : (
        <>
          <div className="grid row1">
            <Cell label="BH Purchase Order No :" id="po" formData={formData} />
            <Cell label="BH Material No :" id="material_no" formData={formData} />
            <Cell label="Revision:" id="revision" formData={formData} />
            <Cell label="BH Line no :" id="line_no" formData={formData} />
          </div>
          <div className="grid row2">
            <Cell label="BH Material Description :" id="material_desc" formData={formData} />
            <Cell label="Batch number:" id="batch_no" formData={formData} />
          </div>
          <div className="grid row3">
            <Cell label="BH standard :" id="standard" formData={formData} />
            <Cell label="Package Date:" id="package_date" formData={formData} />
            <Cell label="Vendor Code:" id="vendor_code" formData={formData} />
          </div>
          <div className="grid row4">
            <Cell label="Compound Code:" id="compound_code" formData={formData} />
            <Cell label="Quantity:" id="quantity" formData={formData} />
            <Cell label="Size:" id="size" formData={formData} />
          </div>
          <div className="grid row5">
            <Cell label="Cure date :" id="cure_date" formData={formData} />
            <Cell label="Expiry date :" id="expiry_date" formData={formData} />
            <Cell label="Country of Origin :" id="origin" formData={formData} />
          </div>
        </>
      )}
    </div>
  );
});

export default LabelPreview;
