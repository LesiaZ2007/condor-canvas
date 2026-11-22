// Copies pdf.js's worker next to the app so PDFs can be opened (served as /pdf.worker.min.mjs).
import { copyFileSync, existsSync } from "node:fs";

const from = "node_modules/pdfjs-dist/build/pdf.worker.min.mjs";
if (existsSync(from)) copyFileSync(from, "public/pdf.worker.min.mjs");
