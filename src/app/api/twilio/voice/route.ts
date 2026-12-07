import { NextResponse } from 'next/server';
import twilio from 'twilio';

const DEFAULT_FROM_NUMBER = '+17372508034';

function normalizePhone(raw: string): string {
  const isWhatsApp = /^whatsapp:/i.test(raw.trim());
  const stripped = raw.replace(/^whatsapp:/i, '').trim();
  const cleaned = stripped.replace(/[\s\-()]/g, '').trim();
  if (!cleaned) return '';
  const e164 = cleaned.startsWith('+')
    ? cleaned
    : /^\d{10}$/.test(cleaned)
    ? `+91${cleaned}`
    : `+${cleaned}`;
  return isWhatsApp ? `whatsapp:${e164}` : e164;
}

async function handleVoiceWebhook(request: Request): Promise<NextResponse> {
  const { VoiceResponse } = twilio.twiml;
  const twiml = new VoiceResponse();

  let rawTo = '';
  if (request.method === 'POST') {
    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('application/x-www-form-urlencoded')) {
      const formData = await request.formData();
      rawTo = String(formData.get('To') || '');
    } else if (contentType.includes('application/json')) {
      const body = await request.json().catch(() => ({}));
      rawTo = String(body.To || body.to || '');
    }
  } else {
    const { searchParams } = new URL(request.url);
    rawTo = searchParams.get('To') || searchParams.get('to') || '';
  }

  const target = normalizePhone(rawTo);
  const callerId = (process.env.TWILIO_PHONE_NUMBER || DEFAULT_FROM_NUMBER).trim();

  if (!target) {
    twiml.say('No destination phone number was provided.');
  } else {
    const dial = twiml.dial({
      callerId,
      record: 'record-from-answer-dual',
    });
    dial.number(target);
  }

  return new NextResponse(twiml.toString(), {
    status: 200,
    headers: { 'Content-Type': 'text/xml; charset=utf-8' },
  });
}

export async function POST(request: Request) {
  return handleVoiceWebhook(request);
}

export async function GET(request: Request) {
  return handleVoiceWebhook(request);
}
