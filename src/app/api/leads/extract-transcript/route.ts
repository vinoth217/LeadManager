import { NextResponse } from 'next/server';
import { extractTranscriptWithAI, evaluateLeadQualityWithAI } from '@/lib/gemini';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const transcript = (body.transcript || '').trim();

    if (!transcript) {
      return NextResponse.json(
        { error: 'Call transcript or meeting notes cannot be empty' },
        { status: 400 }
      );
    }

    const context = body.context || {};

    // 1. Extract the 4 discovery parameters using Gemini AI
    const extraction = await extractTranscriptWithAI(transcript, context);

    // 2. Automatically compute initial Lead Quality Evaluation from the extracted fields
    const evaluation = await evaluateLeadQualityWithAI({
      customer: context.customer || 'Client',
      company: extraction.company || context.company || 'Enterprise Client',
      estimatedBudget: extraction.budget,
      timeline: extraction.timeline,
      callDiscussion: extraction.callDiscussion,
      focusArea: extraction.focusArea || context.focusArea,
    });

    return NextResponse.json({
      success: true,
      extraction,
      evaluation,
    });
  } catch (error) {
    console.error('Error extracting call transcript:', error);
    return NextResponse.json(
      { error: 'Failed to extract call transcript' },
      { status: 500 }
    );
  }
}
