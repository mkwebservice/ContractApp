import { Category, Contract, LanguageCode } from '../types/contract';
import { normalizeCost } from '../lib/calculations';

export interface ComparisonLink {
  label: string;
  provider: string;
  url: string;
  description: string;
}

export interface AiAlternativeResult {
  summary: string;
  alternatives: Array<{
    name: string;
    estimatedMonthlyPrice: string;
    potentialYearlySavings: string;
    notes: string;
  }>;
  sources: Array<{ title: string; url: string }>;
}

/**
 * Generates instant, category-aware comparison portal links (Check24, Verivox, MyDealz, Google).
 */
export function getComparisonLinks(
  contract: Contract,
  category: Category | undefined,
  lang: LanguageCode
): ComparisonLink[] {
  const costs = normalizeCost(contract.amount, contract.billingCycle);
  const monthlyStr = costs.monthly.toFixed(2);
  const compType = category?.comparisonType ?? 'general';
  const links: ComparisonLink[] = [];

  if (compType === 'dsl' || compType === 'mobile') {
    links.push({
      label: lang === 'de' ? 'Check24 DSL & Mobilfunk' : 'Check24 Internet & Mobile',
      provider: 'Check24',
      url:
        compType === 'mobile'
          ? 'https://handytarife.check24.de/'
          : 'https://www.check24.de/dsl/',
      description:
        lang === 'de'
          ? `Vergleiche Tarife unter ${monthlyStr} €/Monat`
          : `Compare tariffs under ${monthlyStr} ${contract.currency}/mo`,
    });
    links.push({
      label: 'Verivox Tarifvergleich',
      provider: 'Verivox',
      url: 'https://www.verivox.de/dsl/',
      description: lang === 'de' ? 'Aktuelle Cashback- & Wechselangebote' : 'Current cashback & switch deals',
    });
  } else if (compType === 'electricity' || compType === 'gas') {
    links.push({
      label: lang === 'de' ? 'Check24 Strom & Gas' : 'Check24 Electricity & Gas',
      provider: 'Check24',
      url: 'https://www.check24.de/strom/',
      description: lang === 'de' ? 'Aktuelle kWh-Preise & Wechselbonus prüfen' : 'Check current kWh rates & bonuses',
    });
    links.push({
      label: 'Verivox Energievergleich',
      provider: 'Verivox',
      url: 'https://www.verivox.de/strom/',
      description: lang === 'de' ? 'Unabhängiger Strom- & Gasvergleich' : 'Independent energy comparison',
    });
  } else if (compType === 'insurance') {
    links.push({
      label: lang === 'de' ? 'Check24 Versicherungen' : 'Check24 Insurance',
      provider: 'Check24',
      url: 'https://www.check24.de/versicherungen/',
      description: lang === 'de' ? 'KFZ, Haftpflicht & Hausrat vergleichen' : 'Compare auto, liability & home insurance',
    });
    links.push({
      label: 'Finanztip Ratgeber',
      provider: 'Finanztip',
      url: `https://www.finanztip.de/suche/?q=${encodeURIComponent(contract.name)}`,
      description: lang === 'de' ? 'Unabhängige Preis-Leistungs-Empfehlungen' : 'Independent consumer recommendations',
    });
  } else if (compType === 'finance') {
    links.push({
      label: 'Finanzfluss Vergleich',
      provider: 'Finanzfluss',
      url: 'https://www.finanzfluss.de/vergleich/',
      description: lang === 'de' ? 'Girokonto, Kreditkarte & Depot vergleichen' : 'Compare bank accounts & cards',
    });
  }

  // Always include MyDealz + tailored Google Search
  links.push({
    label: 'MyDealz Deals',
    provider: 'MyDealz',
    url: `https://www.mydealz.de/search?q=${encodeURIComponent(contract.provider || contract.name)}`,
    description:
      lang === 'de'
        ? 'Aktuelle Community-Deals & Rabattaktionen'
        : 'Current community deals & promo discounts',
  });

  const searchQuery =
    lang === 'de'
      ? `${contract.name} ${contract.provider} günstigere Alternative unter ${monthlyStr} ${contract.currency}`
      : `${contract.name} ${contract.provider} cheaper alternative under ${monthlyStr} ${contract.currency}`;

  links.push({
    label: lang === 'de' ? 'Google Preisvergleich' : 'Google Price Search',
    provider: 'Google',
    url: `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`,
    description:
      lang === 'de'
        ? `Suche nach Alternativen unter ${monthlyStr} ${contract.currency}/Monat`
        : `Search for alternatives under ${monthlyStr} ${contract.currency}/month`,
  });

  return links;
}

/**
 * Calls the Gemini API (using the user's own free Google AI Studio key) with Google Search grounding
 * to find live cheaper alternatives for a specific contract/subscription.
 */
export async function searchCheaperAlternativesWithAI(
  contract: Contract,
  category: Category | undefined,
  apiKey: string,
  lang: LanguageCode
): Promise<AiAlternativeResult> {
  if (!apiKey.trim()) {
    throw new Error('NO_API_KEY');
  }

  const costs = normalizeCost(contract.amount, contract.billingCycle);
  const prompt =
    lang === 'de'
      ? `Ich zahle aktuell ${costs.monthly.toFixed(2)} ${contract.currency}/Monat (${costs.yearly.toFixed(2)} ${contract.currency}/Jahr) für "${contract.name}" beim Anbieter "${contract.provider || 'unbekannt'}" in der Kategorie "${category?.nameDe || category?.name || 'Allgemein'}".
Suche online nach 3 realistischen, aktuellen und günstigeren Alternativen (Fokus auf Deutschland/EU, falls relevant).
Antworte ausschließlich als valides JSON ohne Markdown-Codeblock mit folgender Struktur:
{
  "summary": "Kurze Einschätzung in 1-2 Sätzen, ob der aktuelle Preis gut oder zu teuer ist.",
  "alternatives": [
    {
      "name": "Anbieter & Tarif",
      "estimatedMonthlyPrice": "z. B. ca. 29,99 €/Monat",
      "potentialYearlySavings": "z. B. ca. 180 €/Jahr",
      "notes": "Kurzer Hinweis zu Leistung oder Wechselbonus"
    }
  ]
}`
      : `I currently pay ${costs.monthly.toFixed(2)} ${contract.currency}/month (${costs.yearly.toFixed(2)} ${contract.currency}/year) for "${contract.name}" from provider "${contract.provider || 'unknown'}" in category "${category?.name || 'General'}".
Search online for 3 realistic, current, cheaper alternatives (focus on Germany/EU market if currency is EUR).
Respond strictly as valid JSON without markdown code fences using this structure:
{
  "summary": "Brief 1-2 sentence assessment of whether the current price is competitive or overpriced.",
  "alternatives": [
    {
      "name": "Provider & Plan",
      "estimatedMonthlyPrice": "e.g. ~29.99 EUR/mo",
      "potentialYearlySavings": "e.g. ~180 EUR/yr",
      "notes": "Short note on features or caveats"
    }
  ]
}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      tools: [{ google_search: {} }],
      generationConfig: {
        temperature: 0.3,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data = await response.json();
  const candidate = data?.candidates?.[0];
  const rawText: string =
    candidate?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';

  // Extract grounding sources if present
  const groundingChunks = candidate?.groundingMetadata?.groundingChunks ?? [];
  const sources: Array<{ title: string; url: string }> = groundingChunks
    .filter((c: { web?: { uri?: string; title?: string } }) => c.web?.uri)
    .slice(0, 5)
    .map((c: { web: { uri: string; title?: string } }) => ({
      title: c.web.title || c.web.uri,
      url: c.web.uri,
    }));

  // Strip optional markdown code fences
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as Omit<AiAlternativeResult, 'sources'>;
    return {
      summary: parsed.summary || '',
      alternatives: Array.isArray(parsed.alternatives) ? parsed.alternatives : [],
      sources,
    };
  } catch {
    return {
      summary: rawText || 'No structured results returned.',
      alternatives: [],
      sources,
    };
  }
}
