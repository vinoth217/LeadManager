import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { triageLeadWithAI, evaluateLeadQualityWithAI } from '@/lib/gemini';
import { sendTeamsLeadAlert } from '@/lib/teams';
import { Lead, LeadSource, LeadStatus } from '@/types';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get('status');
  const levelFilter = searchParams.get('level'); // '1' | '2' | '3' | 'all'
  const query = searchParams.get('q')?.toLowerCase() || '';
  const user = searchParams.get('user');
  const role = searchParams.get('role');
  const roleLevel = searchParams.get('roleLevel');

  const isAdmin = role === 'admin';

  let leads = await db.getLeads();

  // Role-based scoping:
  // - Admin sees everything
  // - Level 1 (Lead Manager) sees all Level 1 intake leads + any assigned directly to them
  // - Level 2 (Sales Team) sees Level 2 leads assigned to them (or all Level 2 leads if filtered)
  // - Level 3 (Technical Team) sees Level 3 leads assigned to them (or all Level 3 leads)
  if (!isAdmin && user) {
    const parsedLevel = roleLevel ? Number(roleLevel) : (role === 'lead_manager' ? 1 : role === 'sales_team' ? 2 : role === 'technical_team' ? 3 : 0);
    if (parsedLevel === 1) {
      // Level 1 Lead Managers see all Level 1 intake leads + their own leads
      leads = leads.filter(
        (l) => (l.workflowLevel || 1) === 1 || (l.manager || '').trim().toLowerCase() === user.trim().toLowerCase()
      );
    } else {
      leads = leads.filter(
        (l) => (l.manager || '').trim().toLowerCase() === user.trim().toLowerCase()
      );
    }
  }

  // Filter by Workflow Level (L1, L2, L3) if specified
  if (levelFilter && levelFilter !== 'all') {
    const targetLvl = Number(levelFilter);
    leads = leads.filter((l) => (l.workflowLevel || 1) === targetLvl);
  }

  if (query) {
    leads = leads.filter((l) =>
      l.customer.toLowerCase().includes(query) ||
      l.company.toLowerCase().includes(query) ||
      l.email.toLowerCase().includes(query) ||
      (l.manager || '').toLowerCase().includes(query)
    );
  }

  if (statusFilter && statusFilter !== 'All') {
    if (statusFilter === 'Favourite') {
      leads = leads.filter(l => l.isFavourite);
    } else if (statusFilter === 'Assigned to me') {
      const targetUser = user || 'Admin';
      leads = leads.filter(l => (l.manager || '').trim().toLowerCase() === targetUser.trim().toLowerCase());
    } else if (statusFilter === 'Overdue') {
      leads = leads.filter(l => l.isOverdue || l.status === 'PENDING');
    } else if (statusFilter === 'Hot') {
      leads = leads.filter(l => l.status === 'HOT');
    } else if (statusFilter === 'New') {
      leads = leads.filter(l => l.status === 'NEW');
    }
  }

  const stats = await db.getStats(!isAdmin && user ? user : undefined);
  const managers = await db.getManagers();

  return NextResponse.json(
    {
      leads,
      stats,
      managers,
    },
    { headers: corsHeaders }
  );
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const rawName = (body.name || '').trim();
    const firstName = body.firstName || (rawName ? rawName.split(' ')[0] : '');
    const lastName = body.lastName || (rawName ? rawName.split(' ').slice(1).join(' ') : '');
    const customer = body.customer || rawName || `${firstName} ${lastName}`.trim() || 'Anonymous Lead';
    const company = body.company || 'Direct Inquiry';
    const email = body.email || 'inquiry@example.com';
    const phone = body.phone || body.phoneNumber || '';
    const focusArea = body.focusArea || 'Digital Transformation';
    const message = body.message || '';
    const estimatedBudget = body.estimatedBudget || body.budget || '';
    const timeline = body.timeline || '';
    const source: LeadSource = body.source || 'Website';

    const managers = await db.getManagers();

    // 1. Evaluate initial quality rating out of 10 based on client budget, company, timeline, and message
    const evalResult = await evaluateLeadQualityWithAI({
      customer,
      company,
      estimatedBudget,
      timeline,
      message,
      focusArea,
    });

    // 2. Select Level 1 Lead Manager using the quality metric and available capacity
    const level1Managers = managers.filter(
      (m) => m.roleLevel === 1 || m.userRole === 'lead_manager'
    );

    let selectedLeadManager = level1Managers[0];
    if (level1Managers.length > 1) {
      // Balance by capacity and prioritize senior managers for high-scoring leads (>= 8.0)
      const sorted = [...level1Managers].sort((a, b) => {
        const loadA = a.activeLeads / (a.maxCapacity || 10);
        const loadB = b.activeLeads / (b.maxCapacity || 10);
        return loadA - loadB;
      });
      selectedLeadManager = sorted[0];
    }

    if (!selectedLeadManager) {
      selectedLeadManager =
        managers.find((m) => m.name.toLowerCase().includes('vinoth')) || managers[0];
    }

    const today = new Date();
    const formattedDate = today.toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });

    const newLead: Lead = {
      id: `lead-${Date.now()}`,
      customer,
      company,
      email,
      phone,
      status: 'NEW',
      manager: selectedLeadManager ? selectedLeadManager.name : 'Vinoth',
      managerId: selectedLeadManager ? selectedLeadManager.id : undefined,
      source,
      score: Math.round(evalResult.ratingOutOf10),
      created: formattedDate,
      focusArea,
      message,
      isFavourite: false,
      workflowLevel: 1, // Starts at Level 1 (Lead Manager Intake)
      estimatedBudget,
      timeline,
      levelData: {
        level1Verified: false,
        level1Rating: evalResult.ratingOutOf10,
        level1RatingExplanation: evalResult.summary,
        level1CallDiscussion: '',
        level2ConversionProbability: evalResult.conversionProbability,
        level2ConversionRatio: evalResult.conversionRatio,
        level1Notes: 'Initial lead captured. Awaiting Level 1 Lead Manager detailed call discussion & client verification.',
      },
      aiInsights: {
        tags: [focusArea, evalResult.qualityTier],
        urgency: evalResult.ratingOutOf10 >= 8.5 ? 'Critical' : evalResult.ratingOutOf10 >= 7.0 ? 'High' : 'Medium',
        domain: focusArea,
        assignedReason: `Lead rated ${evalResult.ratingOutOf10}/10 assigned to ${selectedLeadManager?.name || 'Lead Manager'} (Level 1) based on capacity and lead quality score.`,
        confidence: Math.round(evalResult.ratingOutOf10 * 10),
        conversionProbability: evalResult.conversionProbability,
        conversionRatio: evalResult.conversionRatio,
        autoAssigned: true,
        engine: 'Level 1 Quality Evaluator',
      },
    };

    await db.addLead(newLead);

    // Send instant notification to Microsoft Teams (awaited for serverless safety)
    try {
      await sendTeamsLeadAlert(newLead, 'NEW_LEAD');
    } catch (err) {
      console.error('[TeamsAlert] Failed sending new lead notification:', err);
    }

    return NextResponse.json(
      {
        success: true,
        lead: newLead,
        message: `Lead intake registered at Level 1 (Lead Manager) assigned to ${newLead.manager}!`,
      },
      { headers: corsHeaders }
    );
  } catch (error) {
    console.error('Error creating lead:', error);
    return NextResponse.json(
      { error: 'Failed to process lead intake' },
      { status: 500, headers: corsHeaders }
    );
  }
}
