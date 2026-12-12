export function calculateGradeInfo(marks, totalMarks) {
  const safeTotal = Number(totalMarks) > 0 ? Number(totalMarks) : 100;
  const percentage = Number(((Number(marks) / safeTotal) * 100).toFixed(2));

  if (percentage >= 85) return { percentage, grade: 'A', gradePoints: 4.0 };
  if (percentage >= 70) return { percentage, grade: 'B', gradePoints: 3.0 };
  if (percentage >= 60) return { percentage, grade: 'C', gradePoints: 2.0 };
  if (percentage >= 50) return { percentage, grade: 'D', gradePoints: 1.0 };
  return { percentage, grade: 'F', gradePoints: 0.0 };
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
