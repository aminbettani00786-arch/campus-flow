import { getStoredToken } from './api.js';

export async function downloadAuthenticatedCsv(endpoint, filename) {
  const res = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${getStoredToken()}` },
  });
  if (!res.ok) {
    let errMsg = `Export failed (${res.status}).`;
    try {
      const json = await res.json();
      if (json?.error) errMsg = json.error;
    } catch {
      // ignore non-JSON error
    }
    throw new Error(errMsg);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
