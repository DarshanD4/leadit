import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from './firebase';
import { AlignmentVerdict, CompanyCardData, FounderLeader, PipelineStatus } from './types';

export const SHEET_HEADERS = [
  'Company Name',
  'Domain (webId)',
  'Website',
  'Category',
  'Industry',
  'Search Page',
  'Priority Tier',
  'Alignment Verdict',
  'Alignment Score',
  'Pipeline Status',
  'HQ',
  'Founded',
  'Employees',
  'Funding / Stage',
  'Market Standing',
  'Buying Signals',
  'Founders & Leadership',
  'Leader Emails',
  'Company Phone',
  'General Email',
  'Company LinkedIn',
  'Instagram',
  'Current Ideas & Focus',
  'Likely Requirements',
  'Suggested Pitch',
  '7-Step Sales Funnel',
  'Notes',
];

export function extractSheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match) return match[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

export function cardsToSheetRows(cards: CompanyCardData[]): string[][] {
  const rows = cards.map((card) => {
    const leaders = card.founderAndLeadership
      .map((f) => `${f.name} (${f.role}${f.phone ? `, ${f.phone}` : ''})`)
      .join('; ');
    const leaderEmails = card.founderAndLeadership
      .filter((f) => f.email)
      .map((f) => `${f.email} [${f.emailSource}]`)
      .join('; ');
    const funnelSummary = (card.strategyAndAlignment.salesFunnel || [])
      .map((s) => `${s.stepNumber}. ${s.stageName}: ${s.actionPlan}`)
      .join(' | ');

    return [
      card.companyName,
      card.webId,
      card.websiteUrl,
      card.category || card.industry,
      card.industry,
      card.scrapeMeta?.searchPage ? `Page ${card.scrapeMeta.searchPage}` : '',
      card.strategyAndAlignment.priorityTier || '',
      card.strategyAndAlignment.alignmentVerdict,
      String(card.strategyAndAlignment.alignmentScore),
      card.pipelineStatus,
      card.stats.headquarters,
      card.stats.foundedYear || '',
      card.stats.employeeCount,
      card.stats.fundingOrStage,
      card.stats.marketStanding,
      (card.buyingSignals || []).join(' | '),
      leaders,
      leaderEmails,
      card.socialsAndContact.phoneNumber || '',
      card.socialsAndContact.generalEmail || '',
      card.socialsAndContact.companyLinkedin || '',
      card.socialsAndContact.instagramUrl || '',
      card.strategyAndAlignment.currentIdeasAndFocus.join(' | '),
      card.strategyAndAlignment.likelyRequirements.join(' | '),
      card.strategyAndAlignment.suggestedPitch,
      funnelSummary,
      card.notes || '',
    ];
  });

  return [SHEET_HEADERS, ...rows];
}

export function cardsToTsv(cards: CompanyCardData[]): string {
  return cardsToSheetRows(cards)
    .map((row) => row.map((cell) => cell.replace(/[\t\r\n]+/g, ' ')).join('\t'))
    .join('\n');
}

export async function authorizeGoogleSheets(): Promise<string> {
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/spreadsheets');
  provider.setCustomParameters({ prompt: 'consent' });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Could not obtain Google Sheets OAuth access token.');
  }
  return credential.accessToken;
}

export async function pushCardsToGoogleSheet(
  accessToken: string,
  cards: CompanyCardData[],
  existingSheetInput?: string
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  const rows = cardsToSheetRows(cards);
  let spreadsheetId = existingSheetInput ? extractSheetId(existingSheetInput) : null;

  if (!spreadsheetId) {
    const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: {
          title: `Leadit — Company Intelligence (${new Date().toISOString().slice(0, 10)})`,
        },
        sheets: [{ properties: { title: 'Companies' } }],
      }),
    });

    if (!createRes.ok) {
      const err = (await createRes.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new Error(
        err.error?.message ||
          'Failed to create Google Sheet. Ensure Google Sheets API is enabled in your Google Cloud project.'
      );
    }

    const created = (await createRes.json()) as {
      spreadsheetId: string;
      spreadsheetUrl: string;
    };
    spreadsheetId = created.spreadsheetId;
  }

  const updateRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/A1?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: 'A1',
        majorDimension: 'ROWS',
        values: rows,
      }),
    }
  );

  if (!updateRes.ok) {
    const err = (await updateRes.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(err.error?.message || 'Failed to write rows to Google Sheet.');
  }

  return {
    spreadsheetId,
    spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}

function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const char = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

function rowsToCards(rows: string[][]): CompanyCardData[] {
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase());

  const colIndex = (candidates: string[]): number =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));

  const idxName = colIndex(['company name', 'company', 'name']);
  const idxDomain = colIndex(['domain', 'webid']);
  const idxWebsite = colIndex(['website', 'url']);
  const idxCategory = colIndex(['category']);
  const idxIndustry = colIndex(['industry']);
  const idxSearchPage = colIndex(['search page', 'page']);
  const idxVerdict = colIndex(['verdict']);
  const idxScore = colIndex(['score']);
  const idxStatus = colIndex(['pipeline', 'status']);
  const idxHq = colIndex(['hq', 'headquarters', 'location']);
  const idxFounded = colIndex(['founded']);
  const idxEmployees = colIndex(['employee']);
  const idxFunding = colIndex(['funding', 'stage']);
  const idxStanding = colIndex(['standing']);
  const idxLeaders = colIndex(['founders', 'leadership']);
  const idxLeaderEmails = colIndex(['leader email']);
  const idxGeneralEmail = colIndex(['general email', 'email']);
  const idxLinkedin = colIndex(['company linkedin', 'linkedin']);
  const idxIg = colIndex(['instagram']);
  const idxFocus = colIndex(['focus', 'ideas']);
  const idxReqs = colIndex(['requirement']);
  const idxPitch = colIndex(['pitch']);
  const idxNotes = colIndex(['notes']);

  const cards: CompanyCardData[] = [];

  for (const r of rows.slice(1)) {
    const get = (idx: number) => (idx >= 0 ? (r[idx] || '').trim() : '');
    const companyName = get(idxName);
    const rawDomain = get(idxDomain) || get(idxWebsite);
    const webId = rawDomain
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0];

    if (!companyName && !webId) continue;

    const scoreNum = Number(get(idxScore));
    const score = Number.isFinite(scoreNum) && scoreNum > 0 ? Math.min(100, Math.max(0, scoreNum)) : 65;

    const rawVerdict = get(idxVerdict);
    const alignmentVerdict: AlignmentVerdict =
      rawVerdict === 'Strong Fit' || rawVerdict === 'Moderate Fit' || rawVerdict === 'Low Fit'
        ? rawVerdict
        : score >= 72
          ? 'Strong Fit'
          : score >= 45
            ? 'Moderate Fit'
            : 'Low Fit';

    const rawStatus = get(idxStatus).toLowerCase();
    const pipelineStatus: PipelineStatus =
      rawStatus === 'contacted' ||
      rawStatus === 'replied' ||
      rawStatus === 'won' ||
      rawStatus === 'lost'
        ? rawStatus
        : 'new';

    const leaderNames = get(idxLeaders)
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    const leaderEmails = get(idxLeaderEmails)
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);

    const founderAndLeadership: FounderLeader[] = leaderNames.map((entry, idx) => {
      const m = entry.match(/^(.*?)\s*\((.*?)\)$/);
      const name = m ? m[1].trim() : entry;
      const role = m ? m[2].trim() : 'Executive';
      const rawEmail = leaderEmails[idx] || '';
      const emailMatch = rawEmail.match(/([^\s\[]+)\s*(?:\[(.*?)\])?/);
      const email = emailMatch?.[1] || null;
      const src = emailMatch?.[2];
      const emailSource =
        src === 'site_public' || src === 'pattern_guess' || src === 'not_found'
          ? src
          : email
            ? 'pattern_guess'
            : 'not_found';

      return { name, role, email, emailSource, linkedinUrl: null };
    });

    const pageMatch = get(idxSearchPage).match(/\d+/);
    const finalWebId = webId || companyName.toLowerCase().replace(/[^a-z0-9]+/g, '') + '.com';

    cards.push({
      id: finalWebId,
      companyName: companyName || finalWebId,
      webId: finalWebId,
      websiteUrl: get(idxWebsite) || `https://${finalWebId}`,
      logoUrl: `https://logo.clearbit.com/${finalWebId}`,
      industry: get(idxIndustry) || get(idxCategory) || 'General',
      category: get(idxCategory) || get(idxIndustry) || 'General',
      summary: `Imported from Google Sheets (${get(idxCategory) || get(idxIndustry) || 'Company'})`,
      stats: {
        foundedYear: get(idxFounded) || null,
        employeeCount: get(idxEmployees) || 'Unknown',
        headquarters: get(idxHq) || 'Unknown',
        fundingOrStage: get(idxFunding) || 'Unknown',
        marketStanding: get(idxStanding) || 'Imported from Google Sheet',
      },
      founderAndLeadership,
      socialsAndContact: {
        generalEmail: get(idxGeneralEmail) || null,
        companyLinkedin: get(idxLinkedin) || null,
        instagramUrl: get(idxIg) || null,
      },
      strategyAndAlignment: {
        currentIdeasAndFocus: get(idxFocus)
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean),
        likelyRequirements: get(idxReqs)
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean),
        alignmentVerdict,
        alignmentScore: score,
        whyWeAlign: [],
        potentialBlockers: [],
        suggestedPitch: get(idxPitch),
      },
      scrapeMeta: pageMatch
        ? {
            pagesFetched: 0,
            emailsFound: 0,
            socialLinksFound: 0,
            fromCache: false,
            durationMs: 0,
            searchPage: Number(pageMatch[0]),
            discoverySource: 'google_sheets',
          }
        : undefined,
      pipelineStatus,
      notes: get(idxNotes),
    });
  }

  return cards;
}

export async function readCardsFromGoogleSheetOAuth(
  accessToken: string,
  sheetInput: string
): Promise<CompanyCardData[]> {
  const sheetId = extractSheetId(sheetInput);
  if (!sheetId) {
    throw new Error('Enter a valid Google Sheet URL or Spreadsheet ID.');
  }

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/A1:W1000`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(err.error?.message || 'Could not read rows from Google Sheet.');
  }

  const data = (await res.json()) as { values?: string[][] };
  return rowsToCards(data.values || []);
}

export async function readCardsFromPublicGoogleSheetUrl(
  sheetUrl: string
): Promise<CompanyCardData[]> {
  const trimmed = sheetUrl.trim();
  if (!trimmed) {
    throw new Error('Paste a Google Sheet URL first.');
  }

  let csvUrl = trimmed;
  if (!trimmed.includes('output=csv') && !trimmed.includes('format=csv')) {
    const sheetId = extractSheetId(trimmed);
    if (!sheetId) {
      throw new Error('Could not find a Google Sheet ID in that URL.');
    }
    csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
  }

  const res = await fetch(csvUrl);
  if (!res.ok) {
    throw new Error(
      'Could not read the Sheet as public CSV. Share it as "Anyone with the link can view" or use Connect Google & Import.'
    );
  }

  const text = await res.text();
  const rows = parseCsvMatrix(text);
  const cards = rowsToCards(rows);
  if (cards.length === 0) {
    throw new Error('No company rows found in that Google Sheet.');
  }
  return cards;
}
