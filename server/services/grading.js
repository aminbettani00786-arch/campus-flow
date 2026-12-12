import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const scalePath = path.resolve(__dirname, '../seed-data/grading_scale.json');
const rawScale = JSON.parse(fs.readFileSync(scalePath, 'utf8'));

export const GRADING_SCALE = [...rawScale].sort((a, b) => b.minMarks - a.minMarks);

export function calculateGradeInfo(marks, totalMarks) {
  const safeTotal = Number(totalMarks) > 0 ? Number(totalMarks) : 100;
  const percentage = Number(((Number(marks) / safeTotal) * 100).toFixed(2));

  for (const band of GRADING_SCALE) {
    if (percentage >= band.minMarks) {
      return {
        percentage,
        grade: band.grade,
        gradePoints: band.gradePoints,
      };
    }
  }

  const fallback = GRADING_SCALE[GRADING_SCALE.length - 1];
  return {
    percentage,
    grade: fallback.grade,
    gradePoints: fallback.gradePoints,
  };
}

export function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function toCsv(headers, rows) {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return `${lines.join('\n')}\n`;
}
