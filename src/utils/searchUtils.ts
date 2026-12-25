// ============================================================================
// ARABIC & MULTI-FIELD SEARCH NORMALIZATION UTILITIES
// Provides high-precision search across Orders, Clients, and Fabrics
// ============================================================================

import { Order, Client, InventoryFabric } from '../types';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { matchFabricQuery } from './fabricSearch';

/**
 * Normalizes Arabic text for accurate search matching:
 * - Unifies Alif forms (أ, إ, آ, ٱ -> ا)
 * - Unifies Taa Marbuta and Haa (ة -> ه)
 * - Unifies Yaa and Alif Maqsura (ى -> ي)
 * - Unifies Waw with hamza (ؤ -> و)
 * - Unifies Nabrah (ئ -> ي)
 * - Strips all Arabic diacritics / Harakat / Tashkeel
 * - Strips Tatweel (ـ)
 * - Converts Eastern Arabic digits (٠-٩) to Western (0-9)
 */
export function normalizeArabicText(input: string | undefined | null): string {
  if (!input) return '';
  return input
    .trim()
    .toLowerCase()
    // Remove Tashkeel / Harakat
    .replace(/[\u064B-\u065F\u0670]/g, '')
    // Remove Tatweel / Kashida
    .replace(/\u0640/g, '')
    // Normalize Alif
    .replace(/[أإآٱ]/g, 'ا')
    // Normalize Taa Marbuta
    .replace(/ة/g, 'ه')
    // Normalize Yaa / Alif Maqsura
    .replace(/ى/g, 'ي')
    // Normalize Hamza forms
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    // Convert Eastern Arabic & Persian numerals to standard digits
    .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06f0))
    // Clean multiple whitespace
    .replace(/\s+/g, ' ');
}

/**
 * Checks if search query tokens match the text
 */
export function matchesQuery(targetText: string | undefined | null, query: string): boolean {
  if (!query) return true;
  if (!targetText) return false;

  const normalizedTarget = normalizeArabicText(targetText);
  const normalizedQuery = normalizeArabicText(query);

  const queryTokens = normalizedQuery.split(' ').filter(Boolean);
  if (queryTokens.length === 0) return true;

  // Every token must match somewhere in the normalized target text
  return queryTokens.every(token => normalizedTarget.includes(token));
}

/**
 * Normalizes phone numbers to pure digits for flexible matching
 */
export function matchesPhone(targetPhone: string | undefined | null, query: string): boolean {
  if (!targetPhone || !query) return false;
  const cleanTarget = normalizeArabicText(targetPhone).replace(/\D/g, '');
  const cleanQuery = normalizeArabicText(query).replace(/\D/g, '');
  if (!cleanQuery) return false;
  return cleanTarget.includes(cleanQuery);
}

export interface CompiledSearchMatcher {
  hasQuery: boolean;
  tokens: string[];
  queryDigits: string;
  matchesNormalizedFields: (normalizedFields: string[], phoneDigits?: string) => boolean;
}

/**
 * Normalizes and tokenizes a query string once so large list filters only scan pre-normalized strings.
 */
export function prepareSearchMatcher(query: string): CompiledSearchMatcher {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      hasQuery: false,
      tokens: [],
      queryDigits: '',
      matchesNormalizedFields: () => true,
    };
  }
  const normalizedQuery = normalizeArabicText(trimmed);
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  const queryDigits = normalizedQuery.replace(/\D/g, '');

  return {
    hasQuery: tokens.length > 0 || queryDigits.length > 0,
    tokens,
    queryDigits,
    matchesNormalizedFields: (normalizedFields: string[], phoneDigits?: string) => {
      if (queryDigits && phoneDigits && phoneDigits.includes(queryDigits)) {
        return true;
      }
      if (tokens.length === 0) return false;
      for (let i = 0; i < normalizedFields.length; i++) {
        const field = normalizedFields[i];
        if (!field) continue;
        let allMatch = true;
        for (let t = 0; t < tokens.length; t++) {
          if (!field.includes(tokens[t])) {
            allMatch = false;
            break;
          }
        }
        if (allMatch) return true;
      }
      return false;
    },
  };
}

export interface DetailedSearchResults {
  orders: Order[];
  clients: Client[];
  fabrics: InventoryFabric[];
  totalCount: number;
}

/**
 * Executes multi-field high-precision search across orders, clients, and fabrics
 */
export function executePrecisionSearch(
  query: string,
  orders: Order[],
  clients: Client[],
  fabrics: InventoryFabric[] = []
): DetailedSearchResults {
  const cleanQ = query.trim();
  if (!cleanQ) {
    return { orders: [], clients: [], fabrics: [], totalCount: 0 };
  }

  const normalizedQ = normalizeArabicText(cleanQ);

  // Status synonyms
  const isUrgentSearch = normalizedQ.includes('مستعجل') || normalizedQ.includes('عاجل') || normalizedQ.includes('طوارئ') || normalizedQ.includes('سريع');
  const isReadySearch = normalizedQ.includes('جاهز') || normalizedQ.includes('استلام');
  const isSewingSearch = normalizedQ.includes('خياط') || normalizedQ.includes('مكينه');
  const isCuttingSearch = normalizedQ.includes('قص') || normalizedQ.includes('تفصيل');
  const isFittingSearch = normalizedQ.includes('بروف') || normalizedQ.includes('قياس');
  const isDeliveredSearch = normalizedQ.includes('مسلم') || normalizedQ.includes('تسليم');

  // Search orders
  const matchedOrders = orders.filter(order => {
    // 1. Direct field matches
    if (matchesQuery(order.orderNumber, cleanQ)) return true;
    if (matchesQuery(order.clientName, cleanQ)) return true;
    if (matchesPhone(order.clientPhone, cleanQ)) return true;
    if (matchesQuery(order.garmentType, cleanQ)) return true;
    if (matchesQuery(order.fabricDetails, cleanQ)) return true;
    if (matchesQuery(order.inventoryFabricName, cleanQ)) return true;
    if (matchesQuery(order.fabricLocation, cleanQ)) return true;
    if (order.notes && matchesQuery(order.notes, cleanQ)) return true;

    // 2. Status label match
    const statusLabel = ORDER_STATUS_CONFIG[order.status]?.label || '';
    if (matchesQuery(statusLabel, cleanQ)) return true;

    // 3. Semantic status checks
    if (isUrgentSearch && order.isUrgent) return true;
    if (isReadySearch && order.status === 'ready') return true;
    if (isSewingSearch && order.status === 'sewing') return true;
    if (isCuttingSearch && order.status === 'cutting') return true;
    if (isFittingSearch && order.status === 'fitting') return true;
    if (isDeliveredSearch && order.status === 'delivered') return true;

    // 4. Multi-token partial check across concatenated representation
    const combined = `${order.orderNumber} ${order.clientName} ${order.garmentType} ${order.fabricDetails} ${order.fabricLocation || ''} ${statusLabel}`;
    return matchesQuery(combined, cleanQ);
  });

  // Search clients
  const matchedClients = clients.filter(client => {
    if (matchesQuery(client.name, cleanQ)) return true;
    if (matchesPhone(client.phone, cleanQ)) return true;
    if (client.city && matchesQuery(client.city, cleanQ)) return true;
    if (client.address && matchesQuery(client.address, cleanQ)) return true;
    if (client.category && matchesQuery(client.category, cleanQ)) return true;
    if (client.notes && matchesQuery(client.notes, cleanQ)) return true;

    const combined = `${client.name} ${client.phone} ${client.city || ''} ${client.category || ''}`;
    return matchesQuery(combined, cleanQ);
  });

  // Search fabrics
  const matchedFabrics = fabrics.filter(fabric => {
    return matchFabricQuery(fabric, cleanQ);
  });

  return {
    orders: matchedOrders,
    clients: matchedClients,
    fabrics: matchedFabrics,
    totalCount: matchedOrders.length + matchedClients.length + matchedFabrics.length
  };
}
