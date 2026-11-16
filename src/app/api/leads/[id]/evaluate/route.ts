import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { evaluateLeadQualityWithAI } from '@/lib/gemini';

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const existing = await db.getLeadById(params.id);

    if (!existing) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    const evaluation = await evaluateLeadQualityWithAI({
      customer: body.customer || existing.customer,
      company: body.company || existing.company,
      estimatedBudget: body.estimatedBudget || existing.estimatedBudget,
      timeline: body.timeline || existing.timeline,
      callDiscussion: body.callDiscussion || existing.levelData?.level1CallDiscussion || '',
      message: body.message || existing.message,
      focusArea: body.focusArea || existing.focusArea,
    });

    const updatedLevelData = {
      ...(existing.levelData || {}),
      level1Rating: evaluation.ratingOutOf10,
      level1RatingExplanation: evaluation.summary,
      level1CallDiscussion: body.callDiscussion || existing.levelData?.level1CallDiscussion || '',
      level2ConversionProbability: evaluation.conversionProbability,
      level2ConversionRatio: evaluation.conversionRatio,
    };

    const updated = await db.updateLead(params.id, {
      score: Math.round(evaluation.ratingOutOf10),
      company: body.company || existing.company,
      customer: body.customer || existing.customer,
      estimatedBudget: body.estimatedBudget || existing.estimatedBudget,
      timeline: body.timeline || existing.timeline,
      levelData: updatedLevelData,
      aiInsights: existing.aiInsights
        ? {
            ...existing.aiInsights,
            conversionProbability: evaluation.conversionProbability,
            conversionRatio: evaluation.conversionRatio,
          }
        : undefined,
    });

    return NextResponse.json({
      success: true,
      evaluation,
      lead: updated,
    });
  } catch (err) {
    console.error('Error evaluating lead quality:', err);
    return NextResponse.json(
      { error: 'Failed to evaluate lead quality' },
      { status: 500 }
    );
  }
}
