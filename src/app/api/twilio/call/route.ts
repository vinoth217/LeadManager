import { NextResponse } from 'next/server';

const DEFAULT_FROM_NUMBER = '+17372508034';
const DEFAULT_VOICE_URL = 'https://webhooks.twilio.com/v1/Voice/Template/voice_speech_recognition';

function getTwilioConfig() {
  const accountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const authToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const fromNumber = (process.env.TWILIO_PHONE_NUMBER || DEFAULT_FROM_NUMBER).trim();
  const voiceUrl = (process.env.TWILIO_VOICE_URL || DEFAULT_VOICE_URL).trim();
  const authHeader =
    accountSid && authToken
      ? 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64')
      : '';
  return { accountSid, authToken, fromNumber, voiceUrl, authHeader };
}

function normalizePhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '').trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) return cleaned;
  // Default 10-digit numbers to +91 (India)
  if (/^\d{10}$/.test(cleaned)) return `+91${cleaned}`;
  return `+${cleaned}`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function fetchAccountPhoneNumbers(accountSid: string, authHeader: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/IncomingPhoneNumbers.json`,
      { headers: { Authorization: authHeader }, cache: 'no-store' }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.incoming_phone_numbers || []).map((n: { phone_number: string }) => n.phone_number);
  } catch {
    return [];
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const callSid = searchParams.get('callSid');
  const { accountSid, fromNumber, authHeader } = getTwilioConfig();

  if (callSid) {
    try {
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls/${encodeURIComponent(callSid)}.json`,
        { headers: { Authorization: authHeader }, cache: 'no-store' }
      );
      const data = await res.json();
      if (!res.ok) {
        return NextResponse.json(
          { error: data.message || 'Failed to fetch call status' },
          { status: res.status }
        );
      }
      return NextResponse.json({
        callSid: data.sid,
        status: data.status,
        duration: data.duration,
        to: data.to,
        from: data.from,
      });
    } catch (err) {
      console.error('Twilio status error:', err);
      return NextResponse.json({ error: 'Failed to poll Twilio call status' }, { status: 500 });
    }
  }

  const numbers = await fetchAccountPhoneNumbers(accountSid, authHeader);
  return NextResponse.json({
    configured: Boolean(accountSid),
    defaultFromNumber: fromNumber || numbers[0] || '',
    availableNumbers: numbers,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    // Support both { numberA, numberB } and { agentPhone, to }
    const numberB = normalizePhone(String(body.numberB || body.to || ''));
    const numberA = normalizePhone(String(body.numberA || body.agentPhone || ''));
    const leadName = String(body.leadName || 'Client').trim();
    const recordCall = body.record === true;

    if (!numberB) {
      return NextResponse.json(
        { error: 'Client phone number (Number B) is required.' },
        { status: 400 }
      );
    }

    const { accountSid, authToken, fromNumber: envFrom, voiceUrl, authHeader } = getTwilioConfig();
    if (!accountSid || !authToken) {
      return NextResponse.json(
        { error: 'TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN must be configured in .env.local.' },
        { status: 400 }
      );
    }
    let fromNumber = normalizePhone(String(body.from || envFrom || ''));

    if (!fromNumber) {
      const accountNumbers = await fetchAccountPhoneNumbers(accountSid, authHeader);
      if (accountNumbers.length > 0) {
        fromNumber = accountNumbers[0];
      }
    }

    if (!fromNumber) {
      return NextResponse.json(
        {
          error:
            'No Twilio Caller ID (From) number found on this account. Please enter your Twilio phone number or set TWILIO_PHONE_NUMBER in .env.local.',
        },
        { status: 400 }
      );
    }

    const publicBaseUrl = (process.env.PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
    const form = new URLSearchParams();
    form.set('From', fromNumber);

    if (recordCall) {
      form.set('Record', 'true');
    }

    if (numberA) {
      // 2-number voice bridge: call Number A first, then <Dial> Number B so both speak live
      form.set('To', numberA);
      if (publicBaseUrl) {
        form.set(
          'Url',
          `${publicBaseUrl}/api/twilio/bridge?target=${encodeURIComponent(numberB)}`
        );
      } else {
        // Inline TwiML works directly even on localhost without ngrok
        const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Say>Connecting your call to ${escapeXml(leadName)} now.</Say><Dial callerId="${escapeXml(fromNumber)}">${escapeXml(numberB)}</Dial></Response>`;
        form.set('Twiml', twiml);
      }
    } else {
      // Single-number call fallback using configured Twilio Voice Url
      form.set('To', numberB);
      form.set('Url', String(body.url || voiceUrl));
    }

    const twilioRes = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls.json`,
      {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      }
    );

    const twilioData = await twilioRes.json();

    if (!twilioRes.ok) {
      return NextResponse.json(
        {
          error: twilioData.message || 'Twilio rejected the call request.',
          code: twilioData.code,
        },
        { status: twilioRes.status }
      );
    }

    return NextResponse.json({
      success: true,
      callSid: twilioData.sid,
      status: twilioData.status,
      to: numberA || numberB,
      bridgedTo: numberA ? numberB : undefined,
      from: fromNumber,
    });
  } catch (err) {
    console.error('Twilio call error:', err);
    return NextResponse.json(
      { error: 'Unexpected error while initiating Twilio call.' },
      { status: 500 }
    );
  }
}
