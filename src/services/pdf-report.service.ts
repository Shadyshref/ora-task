import { mkdir } from "node:fs/promises";
import path from 'node:path';
import  PDFKit from 'pdfkit';
import PDFDocument from "pdfkit";
import fs from "node:fs";

type ReportInfo = {
    id:string;
    periodStart:Date;
    periodEnd:Date;
}
type snapShot={
    payload:unknown;
 
}

type GenerateAnalyticsReportPdf ={
    reportInfo:ReportInfo;
    summary:snapShot;
    hourlyRegistrations:snapShot;
    incomeTiers:snapShot;
} 

function writeKeyValue(doc: PDFKit.PDFDocument, label: string, value: unknown) {
    doc.font("Helvetica-Bold").text(`${label}: `, { continued: true });
    
    doc.font("Helvetica").text(String(value ?? "-"));
}

function asRecord(value:unknown): Record<string,unknown>{
    if(value && typeof value ==="object" && !Array.isArray(value)){
        return value as Record<string,unknown>;
    }
    return {};

}


export async function generateAnalyticsReportPdf ( input:GenerateAnalyticsReportPdf){
    const reportsDir=path.resolve("generated","reports");
    await mkdir(reportsDir,{recursive:true});

    const fileKey= `generated/reports/${input.reportInfo.id}.pdf`;
    const filePath=path.resolve(fileKey);


    const summaryPayload= asRecord(input.summary.payload);
    const hourlyPayload= asRecord(input.hourlyRegistrations.payload);
    const incomePayload= asRecord(input.incomeTiers.payload);
const doc = new PDFDocument({
    size:"A4",
    margin:50,
});

const stream = fs.createWriteStream(filePath)
doc.pipe(stream);
doc.fontSize(11).font("Helvetica");
  writeKeyValue(doc, "Report ID", input.reportInfo.id);
  writeKeyValue(doc, "Period Start", input.reportInfo.periodStart.toISOString());
  writeKeyValue(doc, "Period End", input.reportInfo.periodEnd.toISOString());

  doc.moveDown();
  doc.fontSize(16).font("Helvetica-Bold").text("Summary");
  doc.moveDown(0.5);
  doc.fontSize(11).font("Helvetica");
  writeKeyValue(doc, "Total Users", summaryPayload.totalUsers);
  writeKeyValue(doc, "Total Income", summaryPayload.totalIncome);
  writeKeyValue(doc, "Income Events Count", summaryPayload.incomeEventsCount);
  writeKeyValue(doc, "Average Income", summaryPayload.averageIncome);

  doc.moveDown();
  doc.fontSize(16).font("Helvetica-Bold").text("Hourly Registrations");
  doc.moveDown(0.5);

  const hourlyCounts = Array.isArray(hourlyPayload.hourlyCounts)
    ? hourlyPayload.hourlyCounts
    : [];

  doc.fontSize(10).font("Helvetica");
  for (const item of hourlyCounts) {
    const row = asRecord(item);
    doc.text(`${row.hour ?? "-"} | count: ${row.count ?? 0}`);
  }

  doc.addPage();
  doc.fontSize(16).font("Helvetica-Bold").text("Income Tiers");
  doc.moveDown(0.5);

  const tiers = Array.isArray(incomePayload.tiers)
    ? incomePayload.tiers
    : [];

  doc.fontSize(10).font("Helvetica");
  for (const item of tiers) {
    const row = asRecord(item);
    doc.text(
      `${row.label ?? "-"} | count: ${row.count ?? 0} | total: ${
        row.totalAmount ?? 0
      }`
    );
  }

  doc.end();

  await new Promise<void>((resolve, reject) => {
    stream.on("finish", resolve);
    stream.on("error", reject);
  });

  return {
    fileKey,
    filePath,
  };
} 