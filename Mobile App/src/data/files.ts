import { Directory, File, Paths } from 'expo-file-system';
import { printToFileAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';
import { api } from './api';

const exportsFolder = () => {
  const folder = new Directory(Paths.cache, 'shared');
  if (!folder.exists) folder.create({ intermediates: true });
  return folder;
};

function exportFile(name: string): File {
  const file = new File(exportsFolder(), name);
  if (file.exists) file.delete();
  return file;
}

// A4 at 72 points per inch
const A4 = { width: 595, height: 842 };

/** Turns the server's report into a PDF and opens the Android share sheet. */
export async function shareReportPdf(scanId: number) {
  const html = await api.reportHtml(scanId);
  const { uri } = await printToFileAsync({ html, ...A4, textZoom: 100 });
  const file = exportFile(`DrDerma-report-${scanId}.pdf`);
  await new File(uri).move(file);
  await shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: 'Share your report' });
}

export async function shareScansCsv(patientId: string) {
  const csv = await api.scansCsv();
  const file = exportFile(`DrDerma-scans-${patientId}.csv`);
  file.create();
  await file.write(csv);
  await shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Share your scan history' });
}

/** Deletes scan photos, reports and exports that this app left in its temporary folder. The image cache clears itself. */
export async function clearPrivateFiles() {
  for (const item of Paths.cache.list()) {
    try {
      const isPrivate = item instanceof Directory
        ? /^(shared|Camera|ImageManipulator|ImagePicker|Print)$/.test(item.name)
        : /\.(jpe?g|png|webp|heic|pdf|csv)$/i.test(item.name);
      if (isPrivate) item.delete();
    } catch {
      // Skip files that are still in use
    }
  }
}
