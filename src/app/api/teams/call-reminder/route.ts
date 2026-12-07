import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { sendTeamsLeadAlert } from '@/lib/teams';

// Deduplicate 30m Teams reminders across multiple open browser tabs
const sentCallReminders = new Set<string>();

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const leadId = String(body.leadId || '').trim();
    const minutesRemaining =
      typeof body.minutesRemaining === 'number' ? body.minutesRemaining : 30;

    if (!leadId) {
      return NextResponse.json({ error: 'leadId is required' }, { status: 400 });
    }

    const lead = await db.getLeadById(leadId);
    if (!lead || !lead.scheduledCall) {
      return NextResponse.json(
        { sent: false, reason: 'Lead or scheduledCall not found' },
        { status: 404 }
      );
    }

    const dedupeKey = `${lead.id}_${lead.scheduledCall.date}_${lead.scheduledCall.time}`;
    if (sentCallReminders.has(dedupeKey)) {
      return NextResponse.json({ sent: false, reason: 'Reminder already sent' });
    }

    const result = await sendTeamsLeadAlert(lead, 'CALL_REMINDER', {
      minutesRemaining,
    });

    if (result.sent) {
      sentCallReminders.add(dedupeKey);
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error('Failed to trigger Teams call reminder:', err);
    return NextResponse.json(
      { sent: false, error: 'Failed to send Teams call reminder' },
      { status: 500 }
    );
  }
}
