import { WorkshopType, AppTab } from '../types';
import type { GuideWorkflowId } from './smartGuideRegistry';

export type AssistantFocusMode = 'general' | 'financial' | 'tailor' | 'client_care';

export interface AssistantAttachment {
  id: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  dataUrl: string;
  name?: string;
}

export interface AssistantAction {
  type:
    | 'NAVIGATE_TAB'
    | 'OPEN_ORDER'
    | 'OPEN_QUICK_POS'
    | 'OPEN_WHATSAPP'
    | 'OPEN_PRODUCTION_BOARD'
    | 'TRIGGER_NEW_ORDER'
    | 'TRIGGER_NEW_CLIENT'
    | 'TRIGGER_DELIVERY_ALERTS'
    | 'TRIGGER_WHATSAPP'
    | 'TRIGGER_SHOP_PROFILE'
    | 'START_GUIDE'
    | 'ASK_QUESTION';
  target?: AppTab | GuideWorkflowId | string;
  label: string;
}

export interface AssistantFollowUp {
  label: string;
  prompt: string;
}

export type ExecutableActionType =
  | 'UPDATE_ORDER_STATUS'
  | 'TOGGLE_ORDER_URGENT'
  | 'RECORD_ORDER_PAYMENT'
  | 'UPDATE_ORDER_NOTES'
  | 'ADJUST_FABRIC_STOCK'
  | 'ADD_WORKSHOP_EXPENSE'
  | 'CREATE_CLIENT'
  | 'PREPARE_ORDER_DRAFT'
  | 'START_GUIDE';

export interface AssistantExecutableAction {
  id: string;
  type: ExecutableActionType;
  title: string;
  summary: string;
  requiresOwner?: boolean;
  payload: Record<string, string | number | boolean | undefined>;
  status?: 'pending' | 'executed' | 'dismissed' | 'error';
  resultMessage?: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  actions?: AssistantAction[];
  executableActions?: AssistantExecutableAction[];
  followUps?: AssistantFollowUp[];
  isError?: boolean;
  retryPrompt?: string;
  mode?: 'fast' | 'deep';
  focus?: AssistantFocusMode;
  attachments?: AssistantAttachment[];
  thinkingDurationSec?: number;
  thinkingSteps?: string[];
}

export interface AssistantSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  workshopType: WorkshopType;
  shopId?: string;
  messages: AssistantMessage[];
}

const STORAGE_KEY = 'ghorzah_assistant_sessions_v1';
const ACTIVE_SESSION_KEY = 'ghorzah_assistant_active_session_id';

/**
 * Parses [ACTION:...], [GUIDE:...], and [FOLLOWUP:...] tags from AI response text.
 * Keeps [METRICS:...] and [CHART:...] in cleanText for rich visual rendering.
 */
export function parseAssistantReplyActions(rawText: string): {
  cleanText: string;
  actions: AssistantAction[];
  followUps: AssistantFollowUp[];
} {
  if (!rawText) return { cleanText: '', actions: [], followUps: [] };

  const actions: AssistantAction[] = [];
  const followUps: AssistantFollowUp[] = [];

  const actionRegex = /\[ACTION:([A-Z_]+)(?::([^|\]]+))?\|([^\]]+)\]/g;
  const guideRegex = /\[GUIDE:([a-z_]+)(?:\|([^\]]+))?\]/g;
  const followUpRegex = /\[FOLLOWUP:([^|\]]+)\|([^\]]+)\]/g;

  const cleanText = rawText
    .replace(guideRegex, (_match, workflowId, label) => {
      const cleanId = String(workflowId || '').trim();
      const cleanLabel = String(label || 'ابدأ الإرشاد التفاعلي').trim();
      if (cleanId) {
        actions.push({
          type: 'START_GUIDE',
          target: cleanId as GuideWorkflowId,
          label: cleanLabel,
        });
      }
      return '';
    })
    .replace(actionRegex, (_match, actionType, target, label) => {
      const cleanLabel = String(label || '').trim();
      if (cleanLabel) {
        actions.push({
          type: actionType as AssistantAction['type'],
          target: target ? (target.trim() as AppTab) : undefined,
          label: cleanLabel,
        });
      }
      return '';
    })
    .replace(followUpRegex, (_match, label, prompt) => {
      const cleanLabel = String(label || '').trim();
      const cleanPrompt = String(prompt || label || '').trim();
      if (cleanLabel) {
        followUps.push({
          label: cleanLabel,
          prompt: cleanPrompt,
        });
      }
      return '';
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { cleanText, actions, followUps };
}

export function formatAssistantTextForPlainCopy(content: string): string {
  if (!content) return '';
  return content
    .replace(/\[(?:ACTION|FOLLOWUP|GUIDE):[^\]]*\]/g, '')
    .replace(/\[METRICS:([^\]]+)\]/g, (_m, body) => {
      const items = String(body)
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean);
      return items.map((item) => `• ${item}`).join('\n');
    })
    .replace(/\[CHART:bar\|([^|\]]+)\|([^\]]+)\]/g, (_m, title, dataStr) => {
      const items = String(dataStr)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      return `${String(title).trim()}:\n${items.map((item) => `- ${item}`).join('\n')}`;
    })
    .replace(/^\s*\|(?:\s*:?-{2,}:?\s*\|)+\s*$/gm, '')
    .replace(/^\s*\|(.+)\|\s*$/gm, (_m, row) =>
      String(row)
        .split('|')
        .map((c) => c.trim())
        .join(' | ')
    )
    .replace(/^#{1,4}\s+/gm, '')
    .replace(/^>\s?(?:\[WHATSAPP\]\s*)?/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function getAllSessions(): AssistantSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('[AssistantStorage] Failed to read sessions:', err);
    return [];
  }
}

export function saveAllSessions(sessions: AssistantSession[]): void {
  if (typeof window === 'undefined') return;
  const trimmed = sessions.slice(0, 30);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch (err) {
    // Gracefully strip image base64 payloads from older sessions if storage quota is tight
    try {
      const lightweight = trimmed.map((session, sIdx) => ({
        ...session,
        messages: session.messages.map((msg) =>
          sIdx > 0 && msg.attachments?.length ? { ...msg, attachments: undefined } : msg
        ),
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lightweight));
    } catch {
      console.error('[AssistantStorage] Failed to save sessions:', err);
    }
  }
}

export function getWorkshopSessions(workshopType?: WorkshopType, shopId?: string): AssistantSession[] {
  const all = getAllSessions();
  return all.filter((s) => {
    const typeMatches = !workshopType || !s.workshopType || s.workshopType === workshopType;
    const shopMatches = !shopId || !s.shopId || s.shopId === shopId;
    return typeMatches && shopMatches;
  });
}

export function getSessionById(sessionId: string, shopId?: string): AssistantSession | null {
  const all = getAllSessions();
  const found = all.find((s) => s.id === sessionId);
  if (!found) return null;
  if (shopId && found.shopId && found.shopId !== shopId) return null;
  return found;
}

export function createNewSession(
  workshopType: WorkshopType = 'thobe',
  initialTitle?: string,
  shopId?: string
): AssistantSession {
  const newSession: AssistantSession = {
    id: `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    title: initialTitle || 'محادثة جديدة',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    workshopType,
    shopId,
    messages: [],
  };

  const sessions = getAllSessions();
  sessions.unshift(newSession);
  saveAllSessions(sessions);
  setActiveSessionId(newSession.id, shopId);
  return newSession;
}

export function saveSession(session: AssistantSession): void {
  const sessions = getAllSessions();
  const index = sessions.findIndex((s) => s.id === session.id);
  const updated: AssistantSession = {
    ...session,
    updatedAt: new Date().toISOString(),
  };

  if (index !== -1) {
    sessions[index] = updated;
  } else {
    sessions.unshift(updated);
  }
  saveAllSessions(sessions);
}

export function deleteSession(sessionId: string, shopId?: string): void {
  const sessions = getAllSessions().filter((s) => s.id !== sessionId);
  saveAllSessions(sessions);
  if (getActiveSessionId(shopId) === sessionId) {
    const key = shopId ? `${ACTIVE_SESSION_KEY}_${shopId}` : ACTIVE_SESSION_KEY;
    localStorage.removeItem(key);
  }
}

export function getActiveSessionId(shopId?: string): string | null {
  if (typeof window === 'undefined') return null;
  const key = shopId ? `${ACTIVE_SESSION_KEY}_${shopId}` : ACTIVE_SESSION_KEY;
  return localStorage.getItem(key) || localStorage.getItem(ACTIVE_SESSION_KEY);
}

export function setActiveSessionId(sessionId: string, shopId?: string): void {
  if (typeof window === 'undefined') return;
  const key = shopId ? `${ACTIVE_SESSION_KEY}_${shopId}` : ACTIVE_SESSION_KEY;
  localStorage.setItem(key, sessionId);
}
