import mammoth from 'mammoth';

/**
 * Cleans Microsoft Teams WebVTT (.vtt) or SubRip (.srt) transcript files
 * into readable "Speaker: Text" lines.
 */
function parseCaptionTranscript(raw: string): string {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const cleaned: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (
      !trimmed ||
      trimmed === 'WEBVTT' ||
      /^\d+$/.test(trimmed) ||
      /^\d{2}:\d{2}(?::\d{2})?[.,]\d{3}\s*-->\s*\d{2}:\d{2}(?::\d{2})?[.,]\d{3}/.test(trimmed)
    ) {
      continue;
    }

    // Format Teams VTT voice tags: <v Speaker Name>Text</v> -> Speaker Name: Text
    const formatted = trimmed
      .replace(/<v\s+([^>]+)>/gi, '$1: ')
      .replace(/<\/v>/gi, '')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (formatted) {
      cleaned.push(formatted);
    }
  }

  return cleaned.join('\n');
}

/**
 * Extracts readable text from an uploaded Microsoft Teams / meeting transcript file
 * (.docx, .doc, .vtt, .srt, .txt).
 */
export async function parseTranscriptFile(file: File): Promise<string> {
  const fileName = file.name.toLowerCase();

  if (fileName.endsWith('.docx')) {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return (result.value || '').trim();
  }

  if (fileName.endsWith('.vtt') || fileName.endsWith('.srt')) {
    const raw = await file.text();
    return parseCaptionTranscript(raw);
  }

  if (fileName.endsWith('.doc')) {
    const raw = await file.text();
    // Handle HTML-formatted .doc exports (common from web portals / Word)
    if (raw.includes('<html') || raw.includes('<body') || raw.includes('<p')) {
      const doc = new DOMParser().parseFromString(raw, 'text/html');
      return (doc.body?.innerText || doc.body?.textContent || '').trim();
    }
    // Fallback for binary .doc: strip non-printable control characters
    return raw.replace(/[^\x20-\x7E\n\r\t]/g, ' ').replace(/\s{2,}/g, ' ').trim();
  }

  // Default: .txt, .md, .csv, etc.
  const text = await file.text();
  return text.trim();
}
