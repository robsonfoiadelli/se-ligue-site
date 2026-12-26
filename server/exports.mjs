import { zipSync, strToU8 } from "fflate";
import { add } from "./api.mjs";
import { fail, escapeHtml, requireUser } from "./security.mjs";
import { listRows, scoped } from "./domain.mjs";
import { csv } from "./content.mjs";
const xml = (v) =>
  escapeHtml(v).replace(/[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD]/g, "");
function workbook(rows) {
  const files = {
    "[Content_Types].xml":
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels":
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml":
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Cadastros" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels":
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    "xl/worksheets/sheet1.xml":
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      rows
        .map(
          (row, i) =>
            '<row r="' +
            (i + 1) +
            '">' +
            row
              .map(
                (v) =>
                  '<c t="inlineStr"><is><t xml:space="preserve">' +
                  xml(v ?? "") +
                  "</t></is></c>",
              )
              .join("") +
            "</row>",
        )
        .join("") +
      "</sheetData></worksheet>",
  };
  return zipSync(
    Object.fromEntries(
      Object.entries(files).map(([k, v]) => [
        k,
        strToU8('<?xml version="1.0" encoding="UTF-8"?>' + v),
      ]),
    ),
  );
}
add("export xlsx", "", false, (s, c, d) => {
  if (!["students", "guests", "authorizations", "contracts"].includes(d.kind))
    fail("Tabela inválida.");
  const rows = listRows(s, d.kind, c, d);
  if (rows.length > 50000) fail("Refine os filtros para até 50.000 registros.");
  const fields = [
      "id",
      "name",
      "student_name",
      "guardian",
      "school_name",
      "class_name",
      "whatsapp",
      "email",
      "created_at",
      ...(d.kind === "authorizations"
        ? [
            "evidence_type",
            "evidence_label",
            "link_status",
            "review_reason",
            "original_student_name",
            "original_school_name",
            "original_class_name",
          ]
        : []),
      ...(d.kind === "contracts" && c.user.role === "admin"
        ? ["package_name", "total", "paid", "delivery"]
        : []),
    ],
    table = [fields, ...rows.map((r) => fields.map((k) => r[k] ?? ""))],
    xlsx = c.action === "xlsx";
  return {
    _download: {
      filename: d.kind + "-" + c.season + (xlsx ? ".xlsx" : ".csv"),
      mime: xlsx
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : "text/csv;charset=utf-8",
      data: Buffer.from(xlsx ? workbook(table) : csv(table)).toString("base64"),
    },
  };
});
