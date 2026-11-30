import { NextResponse } from 'next/server';

const DEFAULT_FROM_NUMBER = '+17372508034';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildBridgeTwiml(request: Request): NextResponse {
  const { searchParams } = new URL(request.url);
  const target = (searchParams.get('target') || '').trim();
  const callerId = (process.env.TWILIO_PHONE_NUMBER || DEFAULT_FROM_NUMBER).trim();

  if (!target) {
    const errorXml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>No target phone number was provided.</Say>
</Response>`;
    return new NextResponse(errorXml, {
      status: 400,
      headers: { 'Content-Type': 'text/xml; charset=utf-8' },
    });
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>Connecting your call now.</Say>
  <Dial callerId="${escapeXml(callerId)}">${escapeXml(target)}</Dial>
</Response>`;

  return new NextResponse(xml, {
    status: 200,
    headers: { 'Content-Type': 'text/xml; charset=utf-8' },
  });
}

export async function POST(request: Request) {
  return buildBridgeTwiml(request);
}

export async function GET(request: Request) {
  return buildBridgeTwiml(request);
}
