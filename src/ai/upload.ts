/**
 * File upload for the Analyse page — some letters arrive as files, not
 * pasteable text. The text is extracted CLIENT-SIDE, on the device:
 * pdf.js for PDF, mammoth for .docx, plain read for .txt. The raw file
 * is never uploaded anywhere and never saved to history — the extracted
 * text goes into the textarea for the user to check and edit, and from
 * there through the SAME pipeline as pasted text (controlled routing,
 * consent, Rules 0–11, verification, rubric, save).
 *
 * What this does NOT do: image OCR. A scanned-image PDF has no text
 * layer, so extraction finds nothing and the error says so plainly.
 * Tesseract is a possible follow-up, not this pass.
 *
 * pdf.js and mammoth are loaded lazily (dynamic import) so they stay
 * out of the first bundle — most visits never upload a file.
 */

export type UploadKind = 'pdf' | 'docx' | 'txt';

export const ACCEPT = '.pdf,.docx,.txt';
export const ACCEPT_LABEL = '.pdf, .docx or .txt';
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_PDF_PAGES = 50;

export interface ExtractedUpload {
  text: string;
  fileName: string;
  kind: UploadKind;
  /** e.g. when only the first 50 pages of a long PDF were read. */
  note?: string;
}

/** File kind from the extension alone — no content sniffing, no upload. */
export function getFileKind(fileName: string): UploadKind | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.docx')) return 'docx';
  if (lower.endsWith('.txt')) return 'txt';
  return null;
}

function fail(message: string): never {
  throw new Error(message);
}

async function extractPdf(arrayBuffer: ArrayBuffer): Promise<{ text: string; note?: string }> {
  const pdfjsLib = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pagesToRead = Math.min(pdf.numPages, MAX_PDF_PAGES);
  const chunks: string[] = [];
  for (let pageNum = 1; pageNum <= pagesToRead; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const line = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (line) chunks.push(line);
  }
  return {
    text: chunks.join('\n\n'),
    note:
      pdf.numPages > MAX_PDF_PAGES
        ? `Only the first ${MAX_PDF_PAGES} pages were read — this PDF has ${pdf.numPages}.`
        : undefined,
  };
}

async function extractDocx(arrayBuffer: ArrayBuffer): Promise<string> {
  const mammoth = (await import('mammoth')).default;
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value;
}

/**
 * Reads a letter file on the device and returns its text. Throws a
 * plain-language error for unsupported types, oversize files, corrupt
 * files, and files with no readable text (e.g. scanned images).
 */
export async function extractTextFromFile(file: File): Promise<ExtractedUpload> {
  const kind = getFileKind(file.name);
  if (!kind) {
    fail(`That file type is not supported yet — ${ACCEPT_LABEL}.`);
  }
  if (file.size > MAX_FILE_BYTES) {
    fail(`That file is ${(file.size / 1024 / 1024).toFixed(1)} MB — OfferLens reads files up to 10 MB.`);
  }
  const arrayBuffer = await file.arrayBuffer();
  let text: string;
  let note: string | undefined;
  try {
    if (kind === 'txt') {
      text = new TextDecoder().decode(arrayBuffer);
    } else if (kind === 'pdf') {
      const pdf = await extractPdf(arrayBuffer);
      text = pdf.text;
      note = pdf.note;
    } else {
      text = await extractDocx(arrayBuffer);
    }
  } catch {
    fail(
      kind === 'pdf'
        ? 'Could not read this PDF — it may be corrupt or password-protected.'
        : 'Could not read this file — it may be corrupt.',
    );
  }
  text = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!text) {
    fail(
      'No readable text found in this file — it may be a scanned image. ' +
        'OfferLens does not do image OCR yet, so paste the text instead.',
    );
  }
  return { text, fileName: file.name, kind: kind as UploadKind, note };
}
