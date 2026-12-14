"use strict";
const sample = [
  ["001","Pens","12"], ["002","Notebooks","5"], ["003","Folders","3"],
  ["002","Notebooks","6"], ["","Clips","2"]
];
function auditSample(rows) {
  const seen = new Set(), clean = [], review = [];
  for (const row of rows) {
    const key = row[0].trim();
    if (!key || seen.has(key)) review.push([...row, key ? "Duplicate ID" : "Missing ID"]);
    else {seen.add(key); clean.push([key, ...row.slice(1)]);}
  }
  return {clean, review};
}
function makeTable(title, fields, rows) {
  const label = document.createElement("p");
  label.className = "tables-title";
  label.textContent = title;
  const wrap = document.createElement("div");
  wrap.className = "table-wrap";
  const table = document.createElement("table");
  table.setAttribute("aria-label", title);
  const head = table.createTHead().insertRow();
  for (const field of fields) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = field;
    head.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const line = body.insertRow();
    for (const value of row) line.insertCell().textContent = value || "—";
  }
  wrap.append(table);
  return [label, wrap];
}
document.getElementById("run").addEventListener("click", event => {
  const out = document.getElementById("tables");
  const status = document.getElementById("result");
  if (!out.hidden) {
    out.hidden = true;
    out.replaceChildren();
    status.textContent = "5 rows ready to check.";
    event.currentTarget.textContent = "Run sample";
    return;
  }
  const {clean, review} = auditSample(sample);
  const fields = ["ID", "Item", "Qty"];
  out.replaceChildren(...makeTable("Clean records", fields, clean), ...makeTable("Needs review", [...fields, "Reason"], review));
  out.hidden = false;
  status.textContent = clean.length + " clean records, " + review.length + " rows flagged.";
  event.currentTarget.textContent = "Reset sample";
});
