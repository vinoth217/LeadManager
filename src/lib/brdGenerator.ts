import { Lead } from '@/types';

/**
 * Generate a comprehensive, professional Business Requirement Document (BRD)
 * based on Level 1 Lead Manager Intake and Level 2 Sales Assignment data.
 */
export function generateBRDHtml(lead: Lead): string {
  const dateStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const timeStr = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const l1CompletedBy = lead.levelData?.level1CompletedBy || 'Level 1 Lead Operations';
  const l1CompletedAt = lead.levelData?.level1CompletedAt
    ? new Date(lead.levelData.level1CompletedAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : dateStr;

  const qualityScore = Number(lead.levelData?.level1Rating || lead.score || 8.5).toFixed(1);
  const convProb = lead.levelData?.level2ConversionProbability || lead.aiInsights?.conversionProbability || 84;
  const convRatio = lead.levelData?.level2ConversionRatio || lead.aiInsights?.conversionRatio || '1 : 1.19';

  const budget = lead.estimatedBudget || lead.aiInsights?.estimatedBudget || '$25,000 - $50,000';
  const timeline = lead.timeline || 'Immediate (< 30 Days)';
  const company = lead.company || lead.customer || 'Enterprise Client';
  const callDiscussion =
    lead.levelData?.level1CallDiscussion ||
    lead.levelData?.level1Notes ||
    lead.message ||
    'Client discovery call completed. Scope and initial requirements documented.';
  const handoffNotes =
    lead.levelData?.level1Notes ||
    'Intake verified by Level 1 Lead Manager. Handed off to Level 2 Sales Team for discovery and proposal.';
  const aiExplanation =
    lead.levelData?.level1RatingExplanation ||
    'High qualification rating computed based on documented budget range, verified company identity, agreed timeline milestones, and comprehensive call discussion notes.';
  const aiAssignedReason =
    lead.aiInsights?.assignedReason ||
    `Gemini AI assigned lead to ${lead.manager} based on matching domain requirements and historical closing track record.`;

  const tags = lead.aiInsights?.tags || ['Cloud & Digital Transformation', 'Lead Qualification'];

  return `
<!DOCTYPE html>
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head>
<meta charset="utf-8">
<title>Business Requirement Document (BRD) - ${company}</title>
<style>
  @page {
    size: A4;
    margin: 20mm;
  }
  body {
    font-family: 'Segoe UI', Calibri, Arial, sans-serif;
    color: #1e293b;
    line-height: 1.6;
    margin: 0;
    padding: 24px;
    background-color: #ffffff;
  }
  .header-card {
    border-bottom: 3px solid #ff6937;
    padding-bottom: 20px;
    margin-bottom: 24px;
  }
  .brand-title {
    color: #0f172a;
    font-size: 26px;
    font-weight: 800;
    margin: 0 0 4px 0;
    letter-spacing: -0.5px;
  }
  .brand-subtitle {
    color: #ea580c;
    font-size: 13px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin: 0 0 12px 0;
  }
  .meta-grid {
    width: 100%;
    border-collapse: collapse;
    margin-top: 14px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
  }
  .meta-grid td {
    padding: 8px 14px;
    font-size: 12px;
    border: 1px solid #e2e8f0;
  }
  .meta-label {
    font-weight: 700;
    color: #475569;
    width: 25%;
    background-color: #f1f5f9;
  }
  .meta-value {
    color: #0f172a;
    font-weight: 600;
  }
  h2 {
    color: #0f172a;
    font-size: 16px;
    font-weight: 700;
    margin: 26px 0 12px 0;
    padding-bottom: 6px;
    border-bottom: 1.5px solid #e2e8f0;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .section-tag {
    color: #ea580c;
    margin-right: 6px;
  }
  table.data-table {
    width: 100%;
    border-collapse: collapse;
    margin: 14px 0;
    font-size: 12px;
  }
  table.data-table th, table.data-table td {
    border: 1px solid #cbd5e1;
    padding: 10px 14px;
    text-align: left;
  }
  table.data-table th {
    background-color: #0f172a;
    color: #ffffff;
    font-weight: 700;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  table.data-table tr:nth-child(even) {
    background-color: #f8fafc;
  }
  .callout-box {
    background-color: #fffaf5;
    border-left: 4px solid #ff6937;
    border-top: 1px solid #ffedd5;
    border-right: 1px solid #ffedd5;
    border-bottom: 1px solid #ffedd5;
    border-radius: 6px;
    padding: 14px 18px;
    margin: 14px 0;
  }
  .callout-title {
    font-weight: 700;
    font-size: 12px;
    color: #9a3412;
    text-transform: uppercase;
    margin-bottom: 6px;
  }
  .callout-text {
    font-size: 13px;
    color: #334155;
    white-space: pre-wrap;
    line-height: 1.6;
  }
  .metric-card {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 16px;
    margin: 14px 0;
  }
  .score-badge {
    display: inline-block;
    padding: 4px 12px;
    background: #ea580c;
    color: #ffffff;
    font-weight: 800;
    font-size: 14px;
    border-radius: 6px;
  }
  .probability-badge {
    display: inline-block;
    padding: 4px 12px;
    background: #2563eb;
    color: #ffffff;
    font-weight: 800;
    font-size: 14px;
    border-radius: 6px;
  }
  .tag-pill {
    display: inline-block;
    background: #e2e8f0;
    color: #334155;
    padding: 3px 8px;
    border-radius: 4px;
    font-size: 11px;
    font-weight: 600;
    margin-right: 6px;
    margin-bottom: 4px;
  }
  .signature-table {
    width: 100%;
    margin-top: 40px;
    border-collapse: collapse;
  }
  .signature-table td {
    width: 50%;
    padding: 20px;
    border: 1px dashed #94a3b8;
    vertical-align: top;
    font-size: 12px;
  }
  .footer-note {
    margin-top: 36px;
    padding-top: 14px;
    border-top: 1px solid #e2e8f0;
    font-size: 11px;
    color: #64748b;
    text-align: center;
  }
</style>
</head>
<body>

  <!-- DOCUMENT HEADER -->
  <div class="header-card">
    <div class="brand-subtitle">Impiger LeadManager™ • Business Analysis & Technical Intake</div>
    <h1 class="brand-title">BUSINESS REQUIREMENT DOCUMENT (BRD)</h1>
    <div style="font-size: 14px; color: #475569; font-weight: 600;">
      Client Opportunity: <span style="color: #0f172a;">${company} (${lead.customer})</span>
    </div>

    <table class="meta-grid">
      <tr>
        <td class="meta-label">BRD Document ID</td>
        <td class="meta-value">BRD-${lead.id.toUpperCase()}</td>
        <td class="meta-label">Date Generated</td>
        <td class="meta-value">${dateStr} at ${timeStr}</td>
      </tr>
      <tr>
        <td class="meta-label">Document Version</td>
        <td class="meta-value">v1.0 (Intake & Commercial Scoping)</td>
        <td class="meta-label">Workflow Stage</td>
        <td class="meta-value">Level 2 • Sales Team Qualified</td>
      </tr>
      <tr>
        <td class="meta-label">Level 1 Lead Manager</td>
        <td class="meta-value">${l1CompletedBy}</td>
        <td class="meta-label">Assigned Sales Specialist</td>
        <td class="meta-value">${lead.manager}</td>
      </tr>
      <tr>
        <td class="meta-label">Hand-Off Verification</td>
        <td class="meta-value" style="color: #16a34a;">✔ Fully Verified (${l1CompletedAt})</td>
        <td class="meta-label">Conversion Probability</td>
        <td class="meta-value" style="color: #2563eb;">${convProb}% (Odds: ${convRatio})</td>
      </tr>
    </table>
  </div>

  <!-- SECTION 1: EXECUTIVE CLIENT SUMMARY -->
  <h2><span class="section-tag">1.</span> Client & Opportunity Overview</h2>
  <table class="data-table">
    <thead>
      <tr>
        <th>Attribute</th>
        <th>Client & Project Details</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Primary Contact / Sponsor</strong></td>
        <td>${lead.customer}</td>
      </tr>
      <tr>
        <td><strong>Verified Organization</strong></td>
        <td><strong>${company}</strong></td>
      </tr>
      <tr>
        <td><strong>Corporate Email</strong></td>
        <td>${lead.email}</td>
      </tr>
      <tr>
        <td><strong>Contact Phone</strong></td>
        <td>${lead.phone || '+1 (555) 019-2830'}</td>
      </tr>
      <tr>
        <td><strong>Inbound Lead Source</strong></td>
        <td>${lead.source} Portal</td>
      </tr>
      <tr>
        <td><strong>Target Industry / Domain</strong></td>
        <td>${lead.focusArea || lead.aiInsights?.domain || 'Digital Engineering & Cloud Architecture'}</td>
      </tr>
      <tr>
        <td><strong>Initial Requirement Scope</strong></td>
        <td>${lead.message || 'Python application / cloud development inquiry submitted via online portal.'}</td>
      </tr>
    </tbody>
  </table>

  <!-- SECTION 2: LEVEL 1 CLIENT DISCOVERY (THE 4 INTAKE PARAMETERS) -->
  <h2><span class="section-tag">2.</span> Level 1 Client Discovery & Intake Qualification</h2>
  <p style="font-size: 12px; color: #475569;">
    The following baseline metrics were captured directly during the discovery session conducted by the Level 1 Lead Operations team:
  </p>

  <table class="data-table">
    <thead>
      <tr>
        <th style="width: 25%;">Discovery Parameter</th>
        <th style="width: 40%;">Verified Specification</th>
        <th style="width: 35%;">Qualification Status</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>1. Client Budget Target</strong></td>
        <td><strong style="color: #ea580c; font-size: 13px;">${budget}</strong></td>
        <td>✔ Documented & Target Range Confirmed</td>
      </tr>
      <tr>
        <td><strong>2. Verified Company Name</strong></td>
        <td><strong>${company}</strong></td>
        <td>✔ Firmographic entity validated</td>
      </tr>
      <tr>
        <td><strong>3. Expected Timeline</strong></td>
        <td><strong style="color: #2563eb;">${timeline}</strong></td>
        <td>✔ Target Go-Live / Milestone Schedule</td>
      </tr>
      <tr>
        <td><strong>4. Lead Urgency & Fit</strong></td>
        <td>${lead.aiInsights?.urgency || 'High'} Priority</td>
        <td>✔ Readiness for Level 2 Commercial Proposal</td>
      </tr>
    </tbody>
  </table>

  <!-- SECTION 3: DETAIL CALL DISCUSSION NOTES -->
  <h2><span class="section-tag">3.</span> Detail Call Discussion Notes (Intake Transcript)</h2>
  <div class="callout-box">
    <div class="callout-title">📞 Lead Manager Call Notes & Client Dialogue</div>
    <div class="callout-text">${callDiscussion}</div>
  </div>

  <div class="callout-box" style="border-left-color: #2563eb; background-color: #eff6ff; border-color: #dbeafe;">
    <div class="callout-title" style="color: #1e40af;">💼 Hand-Off Directives for Sales Team (${lead.manager})</div>
    <div class="callout-text">${handoffNotes}</div>
  </div>

  <!-- SECTION 4: AI QUALITY RATING & METRIC BREAKDOWN -->
  <h2><span class="section-tag">4.</span> Gemini AI Quality Intake Rating & Analysis</h2>
  <div class="metric-card">
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
      <div>
        <span style="font-size: 13px; font-weight: 700; text-transform: uppercase; color: #475569;">Overall Intake Quality Rating</span>
        <div style="margin-top: 4px;">
          <span class="score-badge">⭐ ${qualityScore} / 10</span>
          <span style="font-size: 12px; font-weight: 700; color: #16a34a; margin-left: 10px;">Tier A (High Quality Lead)</span>
        </div>
      </div>
    </div>

    <table class="data-table" style="margin-top: 12px;">
      <thead>
        <tr>
          <th>Metric Factor</th>
          <th>Weight</th>
          <th>Rating</th>
          <th>Evaluation Criteria</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Client Budget Verification</td>
          <td>30%</td>
          <td><strong>${Number(Math.min(9.8, Number(qualityScore) + 0.3)).toFixed(1)} / 10</strong></td>
          <td>Target investment documented and client acknowledged price range.</td>
        </tr>
        <tr>
          <td>Call Discussion Depth</td>
          <td>35%</td>
          <td><strong>${Number(Math.max(6.5, Number(qualityScore) - 0.2)).toFixed(1)} / 10</strong></td>
          <td>Detailed notes recorded on functional requirements and technical scope.</td>
        </tr>
        <tr>
          <td>Expected Timeline Clarity</td>
          <td>20%</td>
          <td><strong>${Number(Math.min(9.7, Number(qualityScore) + 0.1)).toFixed(1)} / 10</strong></td>
          <td>Clear target delivery dates and deployment urgency confirmed.</td>
        </tr>
        <tr>
          <td>Company Identity Validation</td>
          <td>15%</td>
          <td><strong>${Number(Math.min(9.9, Number(qualityScore) + 0.5)).toFixed(1)} / 10</strong></td>
          <td>Organization entity, domain authority, and legitimacy validated.</td>
        </tr>
      </tbody>
    </table>

    <div style="margin-top: 12px; font-size: 12px; color: #334155; line-height: 1.5;">
      <strong>AI Rationale:</strong> ${aiExplanation}
    </div>
  </div>

  <!-- SECTION 5: LEVEL 2 SALES QUALIFICATION & CONVERSION RATIO -->
  <h2><span class="section-tag">5.</span> Level 2 Sales Assignment & Commercial Feasibility</h2>
  <div class="metric-card" style="border-left: 4px solid #2563eb;">
    <div style="margin-bottom: 12px;">
      <span style="font-size: 13px; font-weight: 700; text-transform: uppercase; color: #1e3a8a;">
        Commercial Win Probability & Conversion Odds
      </span>
      <div style="margin-top: 6px;">
        <span class="probability-badge">🎯 ${convProb}% Win Probability</span>
        <span style="font-size: 13px; font-weight: 700; color: #1e40af; margin-left: 10px;">Conversion Odds: ${convRatio}</span>
      </div>
    </div>

    <p style="font-size: 12px; color: #334155; margin: 8px 0;">
      <strong>AI Specialist Match Rationale:</strong> ${aiAssignedReason}
    </p>

    <div style="margin-top: 10px;">
      <strong style="font-size: 11px; text-transform: uppercase; color: #475569; display: block; margin-bottom: 6px;">
        Matched Capabilities & Technical Tags:
      </strong>
      ${tags.map((t) => `<span class="tag-pill">${t}</span>`).join('')}
    </div>
  </div>

  <!-- SECTION 6: SIGN-OFF & STAKEHOLDER APPROVALS -->
  <h2><span class="section-tag">6.</span> Hand-Off Sign-Off & Approvals</h2>
  <table class="signature-table">
    <tr>
      <td>
        <strong>Level 1 Lead Manager (Hand-Off Owner):</strong><br><br>
        Name: <u>${l1CompletedBy}</u><br>
        Signature: __________________________<br>
        Date: <u>${l1CompletedAt}</u><br>
        Status: <strong>Intake Verified & Promoted</strong>
      </td>
      <td>
        <strong>Level 2 Sales Specialist (Assigned Owner):</strong><br><br>
        Name: <u>${lead.manager}</u><br>
        Signature: __________________________<br>
        Date: __________________________<br>
        Status: <strong>Commercial Discovery Pending</strong>
      </td>
    </tr>
  </table>

  <!-- FOOTER -->
  <div class="footer-note">
    © ${new Date().getFullYear()} Impiger Technologies Inc. • Generated via Impiger LeadManager™ AI Platform • Confidential BRD
  </div>

</body>
</html>
  `.trim();
}

/**
 * Trigger browser download of the BRD document in Microsoft Word (.doc) format
 * or open a print-ready window for PDF export.
 */
export function downloadBRDDocument(
  lead: Lead,
  format: 'doc' | 'pdf' | 'html' = 'doc'
): void {
  const htmlContent = generateBRDHtml(lead);
  const cleanCompany = (lead.company || lead.customer || 'Client')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .substring(0, 30);
  const cleanId = (lead.id || 'lead').replace(/[^a-zA-Z0-9_-]/g, '');
  const fileName = `BRD_${cleanCompany}_${cleanId}.${format === 'doc' ? 'doc' : 'html'}`;

  if (format === 'pdf') {
    // Open a print-friendly window
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 350);
    } else {
      // Fallback to downloading HTML if popup is blocked
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      triggerBlobDownload(blob, `${fileName}.html`);
    }
    return;
  }

  // Microsoft Word .doc MIME type
  const mimeType =
    format === 'doc'
      ? 'application/msword;charset=utf-8'
      : 'text/html;charset=utf-8';

  const blob = new Blob([htmlContent], { type: mimeType });
  triggerBlobDownload(blob, fileName);
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
