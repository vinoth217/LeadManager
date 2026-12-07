import { NextResponse } from 'next/server';

const DEFAULT_FROM_NUMBER = '+17372508034';

function normalizePhone(raw: string): string {
  const withoutPrefix = raw.replace(/^whatsapp:/i, '').trim();
  const cleaned = withoutPrefix.replace(/[\s\-()]/g, '').trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) return cleaned;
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

function getWhatsAppConfig() {
  const accountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const authToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const whatsappNumber = normalizePhone(
    process.env.TWILIO_WHATSAPP_NUMBER || process.env.TWILIO_PHONE_NUMBER || DEFAULT_FROM_NUMBER
  );
  const templateSid = (process.env.TWILIO_WHATSAPP_CALL_PERMISSION_TEMPLATE_SID || '').trim();
  const twimlAppSid = (process.env.TWILIO_TWIML_APP_SID || '').trim();
  const publicBaseUrl = (process.env.PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
  const authHeader =
    accountSid && authToken
      ? 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64')
      : '';

  return {
    accountSid,
    authToken,
    whatsappNumber,
    templateSid,
    twimlAppSid,
    publicBaseUrl,
    authHeader,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const callSid = searchParams.get('callSid');
  const { accountSid, authToken, whatsappNumber, twimlAppSid, publicBaseUrl, authHeader } =
    getWhatsAppConfig();

  if (callSid) {
    if (!accountSid || !authHeader) {
      return NextResponse.json(
        { error: 'TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN are required.' },
        { status: 400 }
      );
    }

    try {
      const [callRes, recRes] = await Promise.all([
        fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls/${encodeURIComponent(callSid)}.json`,
          { headers: { Authorization: authHeader }, cache: 'no-store' }
        ),
        fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls/${encodeURIComponent(callSid)}/Recordings.json`,
          { headers: { Authorization: authHeader }, cache: 'no-store' }
        ),
      ]);

      const callData = await callRes.json();
      if (!callRes.ok) {
        return NextResponse.json(
          { error: callData.message || 'Failed to fetch WhatsApp call status.' },
          { status: callRes.status }
        );
      }

      let recordingUrl: string | undefined;
      if (recRes.ok) {
        const recData = await recRes.json();
        const firstRec = (recData.recordings || [])[0];
        if (firstRec?.uri) {
          recordingUrl = `https://api.twilio.com${firstRec.uri.replace('.json', '.mp3')}`;
        }
      }

      return NextResponse.json({
        callSid: callData.sid,
        status: callData.status,
        duration: callData.duration,
        to: callData.to,
        from: callData.from,
        recordingUrl,
      });
    } catch (err) {
      console.error('WhatsApp call status error:', err);
      return NextResponse.json(
        { error: 'Failed to poll WhatsApp call status.' },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    configured: Boolean(accountSid && authToken && whatsappNumber),
    whatsappNumber,
    hasValidTwimlApp: twimlAppSid.startsWith('AP'),
    hasPublicWebhook: Boolean(publicBaseUrl),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = (body.action || 'start_call') as 'request_permission' | 'start_call';
    const targetNumber = normalizePhone(String(body.to || ''));
    const leadName = String(body.leadName || 'Client').trim();
    const leadId = String(body.leadId || '').trim();

    if (!targetNumber) {
      return NextResponse.json(
        { error: 'Client WhatsApp phone number is required.' },
        { status: 400 }
      );
    }

    const {
      accountSid,
      authToken,
      whatsappNumber,
      templateSid,
      publicBaseUrl,
      authHeader,
    } = getWhatsAppConfig();

    if (!accountSid || !authToken) {
      return NextResponse.json(
        { error: 'TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN must be configured in .env.local.' },
        { status: 400 }
      );
    }

    const fromWa = `whatsapp:${normalizePhone(String(body.from || whatsappNumber))}`;
    const toWa = `whatsapp:${targetNumber}`;

    // Step 1: Send WhatsApp Call Permission Request (Meta requirement before outbound call)
    if (action === 'request_permission') {
      const form = new URLSearchParams();
      form.set('From', fromWa);
      form.set('To', toWa);

      if (templateSid) {
        form.set('ContentSid', templateSid);
      } else {
        form.set(
          'Body',
          `Hi ${leadName}, our team at Impiger Technologies would like to connect with you on a quick WhatsApp voice call regarding your inquiry. Please confirm if we can call you now.`
        );
      }

      const msgRes = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      );

      const msgData = await msgRes.json();
      if (!msgRes.ok) {
        return NextResponse.json(
          {
            error: msgData.message || 'Twilio rejected the WhatsApp permission request.',
            code: msgData.code,
          },
          { status: msgRes.status }
        );
      }

      return NextResponse.json({
        success: true,
        action: 'request_permission',
        messageSid: msgData.sid,
        status: msgData.status,
        to: toWa,
        from: fromWa,
      });
    }

    // Step 2: Initiate WhatsApp Business Voice Call with Transcription & Recording
    const form = new URLSearchParams();
    form.set('From', fromWa);
    form.set('To', toWa);

    if (publicBaseUrl) {
      const transcriptWebhook = `${publicBaseUrl}/api/twilio/whatsapp-transcript${
        leadId ? `?leadId=${encodeURIComponent(leadId)}` : ''
      }`;
      const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Start>
    <Transcription statusCallbackUrl="${escapeXml(transcriptWebhook)}" track="both_tracks" />
  </Start>
  <Say>Connecting your WhatsApp call with ${escapeXml(leadName)}.</Say>
  <Dial callerId="${escapeXml(fromWa)}" record="record-from-answer-dual">${escapeXml(toWa)}</Dial>
</Response>`;
      form.set('Twiml', twiml);
      form.set('Record', 'true');
      form.set('RecordingStatusCallback', transcriptWebhook);
    } else {
      const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>Connecting your WhatsApp call with ${escapeXml(leadName)}.</Say>
  <Dial callerId="${escapeXml(fromWa)}">${escapeXml(toWa)}</Dial>
</Response>`;
      form.set('Twiml', twiml);
    }

    const callRes = await fetch(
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

    const callData = await callRes.json();
    if (!callRes.ok) {
      return NextResponse.json(
        {
          error: callData.message || 'Twilio rejected the WhatsApp voice call.',
          code: callData.code,
        },
        { status: callRes.status }
      );
    }

    return NextResponse.json({
      success: true,
      action: 'start_call',
      callSid: callData.sid,
      status: callData.status,
      to: toWa,
      from: fromWa,
    });
  } catch (err) {
    console.error('WhatsApp call error:', err);
    return NextResponse.json(
      { error: 'Unexpected error while initiating WhatsApp call.' },
      { status: 500 }
    );
  }
}
