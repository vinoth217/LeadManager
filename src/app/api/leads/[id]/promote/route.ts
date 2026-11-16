import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { assignLeadToLevel2WithAI, assignLeadToLevel3WithAI } from '@/lib/gemini';
import { sendTeamsLeadAlert } from '@/lib/teams';
import { Lead } from '@/types';

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const targetLevel = Number(body.targetLevel) as 2 | 3;
    const promotedBy = body.promotedBy || 'Lead Manager';
    const notes = body.notes || '';
    const basicInfo = body.basicInfo || {};

    const existing = await db.getLeadById(params.id);
    if (!existing) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    const allManagers = await db.getManagers();

    if (targetLevel === 2) {
      // Level 1 -> Level 2 Promotion:
      // Gemini AI analyzes the client's verified information (Budget, Company, Timeline, Call Discussion)
      // and decides the optimal Level 2 Sales specialist along with Lead Conversion Probability Ratio!
      const leadForAI = {
        customer: basicInfo.customer || existing.customer,
        company: basicInfo.company || existing.company,
        email: basicInfo.email || existing.email,
        phone: basicInfo.phone || existing.phone,
        focusArea: basicInfo.focusArea || existing.focusArea,
        message: basicInfo.message || existing.message,
        estimatedBudget: basicInfo.estimatedBudget || existing.estimatedBudget,
        timeline: basicInfo.timeline || existing.timeline,
        callDiscussion: basicInfo.callDiscussion || existing.levelData?.level1CallDiscussion || '',
        level1Notes: notes || 'Client basic information verified by Level 1 Lead Manager.',
      };

      const aiResult = await assignLeadToLevel2WithAI(leadForAI, allManagers);

      const assignedManager = body.manualAssignedUser
        ? (allManagers.find((m) => m.name === body.manualAssignedUser) || {
            name: body.manualAssignedUser,
            id: undefined,
          })
        : {
            name: aiResult.assignedManagerName,
            id: aiResult.assignedManagerId,
          };

      const updatedLevelData = {
        ...(existing.levelData || {}),
        level1Verified: true,
        level1CompletedAt: new Date().toISOString(),
        level1CompletedBy: promotedBy,
        level1Notes: notes || 'Client basic info verified and handed off to Sales.',
        level1CallDiscussion: basicInfo.callDiscussion || existing.levelData?.level1CallDiscussion || '',
        level1Rating: aiResult.qualityScore,
        level2AssignedTo: assignedManager.name,
        level2AssignedReason: aiResult.assignedReason,
        level2AssignedConfidence: aiResult.confidenceScore,
        level2ConversionProbability: aiResult.conversionProbability,
        level2ConversionRatio: aiResult.conversionRatio,
        level2ConversionAnalysis: aiResult.conversionAnalysis,
      };

      const updatedLeadData: Partial<Lead> = {
        workflowLevel: 2,
        manager: assignedManager.name,
        managerId: assignedManager.id,
        status: existing.status === 'NEW' ? 'OPEN' : existing.status,
        score: Math.round(aiResult.qualityScore),
        customer: basicInfo.customer || existing.customer,
        company: basicInfo.company || existing.company,
        email: basicInfo.email || existing.email,
        phone: basicInfo.phone || existing.phone,
        focusArea: basicInfo.focusArea || existing.focusArea,
        message: basicInfo.message || existing.message,
        estimatedBudget: basicInfo.estimatedBudget || existing.estimatedBudget,
        timeline: basicInfo.timeline || existing.timeline,
        levelData: updatedLevelData,
        aiInsights: {
          tags: aiResult.tags,
          urgency: aiResult.urgency,
          domain: aiResult.domain,
          assignedReason: aiResult.assignedReason,
          confidence: aiResult.confidenceScore,
          conversionProbability: aiResult.conversionProbability,
          conversionRatio: aiResult.conversionRatio,
          autoAssigned: true,
          engine: aiResult.engine,
        },
      };

      const updated = await db.updateLead(params.id, updatedLeadData);

      // Send Teams Notification
      if (updated) {
        try {
          await sendTeamsLeadAlert(updated, 'LEVEL_PROMOTION', {
            promotedToLevel: 2,
            promotedBy,
            assignedReason: aiResult.assignedReason,
          });
        } catch (err) {
          console.error('[TeamsAlert] Failed level promotion alert:', err);
        }
      }

      return NextResponse.json({
        success: true,
        lead: updated,
        aiDecision: aiResult,
        assignedTo: assignedManager.name,
        confidence: aiResult.confidenceScore,
        qualityScore: aiResult.qualityScore,
        conversionProbability: aiResult.conversionProbability,
        conversionRatio: aiResult.conversionRatio,
        conversionAnalysis: aiResult.conversionAnalysis,
        reason: aiResult.assignedReason,
        message: `Lead promoted to Level 2 (Sales Team) and assigned to ${assignedManager.name} via Gemini AI! Conversion Probability: ${aiResult.conversionProbability}% (${aiResult.conversionRatio})`,
      });
    } else if (targetLevel === 3) {
      // Level 2 -> Level 3 Promotion: Technical Team Scoping Hand-off
      const techDecision = await assignLeadToLevel3WithAI(existing, allManagers);

      const assignedTech = body.manualAssignedUser
        ? (allManagers.find((m) => m.name === body.manualAssignedUser) || {
            name: body.manualAssignedUser,
            id: undefined,
          })
        : {
            name: techDecision.assignedTechUserName,
            id: techDecision.assignedTechUserId,
          };

      const updatedLevelData = {
        ...(existing.levelData || {}),
        level2CompletedAt: new Date().toISOString(),
        level2CompletedBy: promotedBy,
        level2Notes: notes || 'Commercial discovery completed. Escalated to Technical Team for architecture review.',
        level3AssignedTo: assignedTech.name,
        level3AssignedReason: techDecision.assignedReason,
        level3TechStack: techDecision.recommendedTechStack,
      };

      const updatedLeadData: Partial<Lead> = {
        workflowLevel: 3,
        manager: assignedTech.name,
        managerId: assignedTech.id,
        levelData: updatedLevelData,
      };

      const updated = await db.updateLead(params.id, updatedLeadData);

      if (updated) {
        try {
          await sendTeamsLeadAlert(updated, 'LEVEL_PROMOTION', {
            promotedToLevel: 3,
            promotedBy,
            assignedReason: techDecision.assignedReason,
          });
        } catch (err) {
          console.error('[TeamsAlert] Failed level 3 promotion alert:', err);
        }
      }

      return NextResponse.json({
        success: true,
        lead: updated,
        aiDecision: techDecision,
        message: `Lead escalated to Level 3 (Technical Team) and assigned to ${assignedTech.name}!`,
      });
    }

    return NextResponse.json({ error: 'Invalid target level' }, { status: 400 });
  } catch (error) {
    console.error('API /leads/[id]/promote error:', error);
    return NextResponse.json(
      { error: 'Failed to promote lead', details: String(error) },
      { status: 500 }
    );
  }
}
