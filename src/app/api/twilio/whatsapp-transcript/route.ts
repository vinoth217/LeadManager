import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// In-memory store for recent live transcripts keyed by CallSid (for fast UI polling)
const liveTranscriptStore = new Map<
  string,
  { lines: string[]; recordingUrl?: string; updatedAt: string }
>();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const callSid = (searchParams.get('callSid') || '').trim();

  if (!callSid) {
    return NextResponse.json({ transcript: '', lines: [] });
  }

  const entry = liveTranscriptStore.get(callSid);
  return NextResponse.json({
    callSid,
    transcript: entry ? entry.lines.join('\n') : '',
    lines: entry?.lines || [],
    recordingUrl: entry?.recordingUrl,
    updatedAt: entry?.updatedAt,
  });
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const leadId = (searchParams.get('leadId') || '').trim();
    const contentType = request.headers.get('content-type') || '';

    let callSid = '';
    let transcriptChunk = '';
    let track = '';
    let recordingUrl = '';
    let eventType = '';

    if (contentType.includes('application/x-www-form-urlencoded')) {
      const form = await request.formData();
      callSid = String(form.get('CallSid') || '');
      eventType = String(form.get('TranscriptionEvent') || '');
      track = String(form.get('Track') || '');
      recordingUrl = String(form.get('RecordingUrl') || '');

      const rawData = form.get('TranscriptionData');
      if (rawData) {
        try {
          const parsed = JSON.parse(String(rawData));
          transcriptChunk = String(parsed.transcript || '');
        } catch {
          transcriptChunk = String(rawData);
        }
      }
    } else {
      const body = await request.json().catch(() => ({}));
      callSid = String(body.CallSid || body.callSid || '');
      transcriptChunk = String(body.transcript || body.TranscriptionData?.transcript || '');
      track = String(body.Track || body.track || '');
      recordingUrl = String(body.RecordingUrl || body.recordingUrl || '');
      eventType = String(body.TranscriptionEvent || body.event || '');
    }

    if (callSid && (transcriptChunk || recordingUrl)) {
      const existing = liveTranscriptStore.get(callSid) || {
        lines: [],
        updatedAt: new Date().toISOString(),
      };

      if (transcriptChunk.trim()) {
        const speakerLabel =
          track === 'inbound_track'
            ? 'Client'
            : track === 'outbound_track'
            ? 'Agent'
            : 'Speaker';
        existing.lines.push(`${speakerLabel}: ${transcriptChunk.trim()}`);
      }
      if (recordingUrl) {
        existing.recordingUrl = `${recordingUrl}.mp3`;
      }
      existing.updatedAt = new Date().toISOString();
      liveTranscriptStore.set(callSid, existing);
    }

    // Persist completed transcript onto the Lead's Level 1/2 notes if leadId is provided
    if (leadId && callSid && (eventType === 'transcription-stopped' || transcriptChunk.trim())) {
      const entry = liveTranscriptStore.get(callSid);
      const fullTranscript = entry?.lines.join('\n').trim();
      if (fullTranscript) {
        const lead = await db.getLeadById(leadId);
        if (lead) {
          const existingNotes = (lead.levelData?.level1CallDiscussion || '').trim();
          const whatsappBlock = `[WhatsApp Call Transcript]\n${fullTranscript}`;
          const nextDiscussion = existingNotes.includes('[WhatsApp Call Transcript]')
            ? existingNotes.replace(/\[WhatsApp Call Transcript\][\s\S]*$/, whatsappBlock)
            : existingNotes
            ? `${existingNotes}\n\n${whatsappBlock}`
            : whatsappBlock;

          await db.updateLead(leadId, {
            levelData: {
              ...(lead.levelData || {}),
              level1CallDiscussion: nextDiscussion,
            },
          });
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('WhatsApp transcript webhook error:', err);
    return NextResponse.json({ error: 'Failed to process transcript webhook' }, { status: 500 });
  }
}
