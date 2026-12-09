/**
 * Deterministic client-side Natural Language Mission parser.
 * Converts coordinator text (e.g. "Need 400 water bottles near Aluva immediately")
 * into strict RequestCreate fields validated by the existing FastAPI Pydantic schema.
 * No free text ever reaches the backend or Gemini LLM.
 */

const ITEM_KEYWORDS = [
  { item: 'water', patterns: ['water', 'bottle', 'bottles', 'drinking', 'hydration'] },
  { item: 'medicine', patterns: ['medicine', 'medical', 'med', 'meds', 'kit', 'kits', 'insulin', 'antibiotic'] },
  { item: 'food', patterns: ['food', 'ration', 'rations', 'meal', 'meals', 'rice', 'grain'] },
  { item: 'blankets', patterns: ['blanket', 'blankets', 'bedding', 'shelter', 'tarpaulin'] },
];

const CAMP_ALIASES = [
  { id: 'camp_aluva', patterns: ['aluva', 'alpha', 'camp a', 'camp 1'] },
  { id: 'camp_paravur', patterns: ['paravur', 'north paravur', 'bravo', 'camp b', 'camp 2'] },
  { id: 'camp_angamaly', patterns: ['angamaly', 'charlie', 'camp c', 'camp 3'] },
  { id: 'camp_muvattupuzha', patterns: ['muvattupuzha', 'delta', 'camp d', 'camp 4'] },
];

export function parseNaturalLanguageMission(text, camps = []) {
  const lower = (text || '').toLowerCase().trim();
  if (!lower) {
    return null;
  }

  // Quantity (clamped 1..5000)
  const qtyMatch = lower.match(/\b(\d{1,5})\b/);
  const rawQty = qtyMatch ? Number(qtyMatch[1]) : 200;
  const quantity = Math.max(1, Math.min(5000, rawQty));

  // Item
  let item = 'medicine';
  for (const entry of ITEM_KEYWORDS) {
    if (entry.patterns.some((p) => lower.includes(p))) {
      item = entry.item;
      break;
    }
  }

  // Camp
  let campId = camps[0]?.id || 'camp_aluva';
  let matchedAlias = false;
  for (const alias of CAMP_ALIASES) {
    if (alias.patterns.some((p) => lower.includes(p))) {
      campId = alias.id;
      matchedAlias = true;
      break;
    }
  }
  if (!matchedAlias && camps.length > 0) {
    const dynamicMatch = camps.find((c) =>
      lower.includes(c.name.toLowerCase().split(' ')[0])
    );
    if (dynamicMatch) {
      campId = dynamicMatch.id;
    }
  }

  // Urgency
  let urgency = 3;
  if (/(immediately|critical|emergency|sos|asap|life|urgent)/i.test(lower)) {
    urgency = 5;
  } else if (/(high|priority|fast|soon)/i.test(lower)) {
    urgency = 4;
  } else if (/(low|routine|later)/i.test(lower)) {
    urgency = 2;
  }

  return {
    camp_id: campId,
    item,
    quantity,
    urgency,
  };
}
