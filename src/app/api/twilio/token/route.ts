import { NextResponse } from 'next/server';
import twilio from 'twilio';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawIdentity = searchParams.get('identity') || 'lead_manager_agent';
  const identity = rawIdentity.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 64) || 'lead_manager_agent';

  const accountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const apiKey = (process.env.TWILIO_API_KEY || '').trim();
  const apiSecret = (process.env.TWILIO_API_SECRET || '').trim();
  const twimlAppSid = (process.env.TWILIO_TWIML_APP_SID || '').trim();

  const missingVars: string[] = [];
  if (!accountSid) missingVars.push('TWILIO_ACCOUNT_SID');
  if (!apiKey) missingVars.push('TWILIO_API_KEY');
  if (!apiSecret) missingVars.push('TWILIO_API_SECRET');
  if (!twimlAppSid) missingVars.push('TWILIO_TWIML_APP_SID');

  if (missingVars.length > 0) {
    return NextResponse.json(
      {
        error: `Browser calling requires ${missingVars.join(', ')} in .env.local.`,
        missingVars,
      },
      { status: 400 }
    );
  }

  try {
    const { AccessToken } = twilio.jwt;
    const { VoiceGrant } = AccessToken;

    const token = new AccessToken(accountSid, apiKey, apiSecret, {
      identity,
      ttl: 3600,
    });

    const voiceGrant = new VoiceGrant({
      outgoingApplicationSid: twimlAppSid,
      incomingAllow: false,
    });

    token.addGrant(voiceGrant);

    return NextResponse.json({
      token: token.toJwt(),
      identity,
    });
  } catch (err) {
    console.error('Failed to generate Twilio Access Token:', err);
    return NextResponse.json(
      { error: 'Failed to generate Twilio Voice token.' },
      { status: 500 }
    );
  }
}
