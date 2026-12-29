import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import {
  AssistantFocusMode,
  AssistantInputMessage,
  ShopContextPayload,
  WorkshopRoleKey,
  analyzeKhayatPromptRouting,
  buildKhayatSystemInstruction,
  safeTruncateUnicode,
  sanitizeShopRecordsIndex,
} from '../../server/khayatAssistant';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const VALID_FOCUS_MODES = new Set<AssistantFocusMode>([
  'general',
  'financial',
  'tailor',
  'client_care',
]);

const VALID_ROLES = new Set<WorkshopRoleKey>(['owner', 'tailor', 'receptionist']);

const MAX_BODY_BYTES = 6_500_000;
const MAX_MESSAGES = 12;
const MAX_MESSAGE_CHARS = 4_000;
const MAX_IMAGES_PER_REQUEST = 2;
const MAX_IMAGE_BASE64_LEN = 4_500_000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

let cachedFirebaseWebApiKey: string | null = null;

function getFirebaseWebApiKey(): string {
  if (cachedFirebaseWebApiKey !== null) return cachedFirebaseWebApiKey;
  const fromEnv = String(process.env.FIREBASE_WEB_API_KEY || '').trim();
  if (fromEnv) {
    cachedFirebaseWebApiKey = fromEnv;
    return fromEnv;
  }
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(process.cwd(), '..', '..', 'firebase-applet-config.json'),
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as { apiKey?: string };
        if (parsed?.apiKey && typeof parsed.apiKey === 'string') {
          cachedFirebaseWebApiKey = parsed.apiKey.trim();
          return cachedFirebaseWebApiKey;
        }
      }
    } catch {
      // ignore missing/unreadable candidate path
    }
  }
  cachedFirebaseWebApiKey = '';
  return '';
}

const PLATFORM_ADMIN_EMAILS = new Set([
  'gssar982@gmail.com',
  'xxgssar123@gmail.com',
  'imamal.nawawi.mosque@gmail.com',
  'asem0177556@gmail.com',
]);

interface VerifiedCaller {
  subjectId: string;
  roleOverride: WorkshopRoleKey;
}

function verifyHmacSessionToken(rawToken: string): VerifiedCaller | null {
  const secret = String(process.env.ADMIN_SESSION_SECRET || '').trim();
  if (!secret || secret.length < 32) return null;

  const prefix = rawToken.startsWith('TK_SRV_')
    ? 'TK_SRV_'
    : rawToken.startsWith('TK_WKS_')
      ? 'TK_WKS_'
      : '';
  if (!prefix) return null;

  const body = rawToken.slice(prefix.length);
  const dotIdx = body.lastIndexOf('.');
  if (dotIdx <= 0) return null;

  const payloadB64 = body.slice(0, dotIdx);
  const providedHmac = body.slice(dotIdx + 1);
  if (!payloadB64 || !/^[a-f0-9]{64}$/i.test(providedHmac)) return null;

  const expectedHmac = crypto
    .createHmac('sha256', secret)
    .update(`${prefix}${payloadB64}`)
    .digest('hex');

  const sigBuf = Buffer.from(providedHmac.toLowerCase(), 'hex');
  const expectedBuf = Buffer.from(expectedHmac, 'hex');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      exp?: number;
      id?: string;
      userId?: string;
      email?: string;
      role?: string;
    };
    const now = Date.now();
    if (
      !decoded ||
      typeof decoded.exp !== 'number' ||
      decoded.exp <= now ||
      decoded.exp - now > 24 * 60 * 60 * 1000
    ) {
      return null;
    }
    const subjectId = `srv:${String(decoded.userId || decoded.id || decoded.email || 'user').slice(0, 80)}`;
    if (prefix === 'TK_SRV_') {
      return { subjectId, roleOverride: 'owner' };
    }
    const roleCandidate = String(decoded.role || 'tailor') as WorkshopRoleKey;
    return {
      subjectId,
      roleOverride: VALID_ROLES.has(roleCandidate) ? roleCandidate : 'tailor',
    };
  } catch {
    return null;
  }
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedCaller | null> {
  const apiKey = getFirebaseWebApiKey();
  if (!apiKey || !idToken || idToken.length < 40 || idToken.length > 8192) {
    return null;
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json().catch(() => null)) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean; disabled?: boolean }>;
    } | null;
    const user = Array.isArray(data?.users) ? data.users[0] : null;
    if (!user?.localId || user.disabled === true || user.emailVerified !== true) {
      return null;
    }
    const normalizedEmail = String(user.email || '').trim().toLowerCase();
    const isAdminEmail = Boolean(normalizedEmail && PLATFORM_ADMIN_EMAILS.has(normalizedEmail));
    return {
      subjectId: `fb:${String(user.localId).slice(0, 128)}`,
      roleOverride: isAdminEmail ? 'owner' : 'tailor',
    };
  } catch {
    return null;
  }
}

function checkRateLimit(subjectKey: string): boolean {
  const now = Date.now();
  if (rateLimitStore.size > 500) {
    for (const [key, entry] of rateLimitStore.entries()) {
      if (entry.resetAt <= now) rateLimitStore.delete(key);
    }
  }
  const existing = rateLimitStore.get(subjectKey);
  if (!existing || existing.resetAt <= now) {
    rateLimitStore.set(subjectKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  existing.count += 1;
  return true;
}

function buildAllowedCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin');
  const headers: Record<string, string> = {
    Vary: 'Origin',
  };
  if (!origin) return headers;

  const allowedOrigins = new Set<string>();
  try {
    allowedOrigins.add(new URL(req.url).origin);
  } catch {
    // ignore malformed URL
  }
  for (const envUrl of [process.env.URL, process.env.DEPLOY_PRIME_URL, process.env.APP_URL]) {
    if (envUrl) {
      try {
        allowedOrigins.add(new URL(envUrl).origin);
      } catch {
        // ignore invalid env URL
      }
    }
  }

  if (allowedOrigins.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization, Accept';
  }
  return headers;
}

function jsonResponse(
  status: number,
  body: Record<string, unknown>,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders,
    },
  });
}

function extractMessageText(msg: AssistantInputMessage): string {
  if (typeof msg?.content === 'string') return msg.content;
  if (Array.isArray(msg?.parts)) {
    return msg.parts
      .map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .filter(Boolean)
      .join('\n');
  }
  return '';
}

function buildInteractionInput(messages: AssistantInputMessage[]) {
  const recent = messages.slice(-MAX_MESSAGES);
  const contentBlocks: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; mime_type: string; data: string }
  > = [];

  let attachedImagesCount = 0;
  const historyLines: string[] = [];

  for (let i = 0; i < recent.length; i++) {
    const msg = recent[i];
    const isLast = i === recent.length - 1;
    const isAssistant = msg?.role === 'assistant' || msg?.role === 'model';
    const text = safeTruncateUnicode(extractMessageText(msg), MAX_MESSAGE_CHARS).trim();

    if (isLast && !isAssistant && Array.isArray(msg?.attachments)) {
      for (const att of msg.attachments) {
        if (attachedImagesCount >= MAX_IMAGES_PER_REQUEST) break;
        const mime = String(att?.mimeType || '').trim().toLowerCase();
        const rawData = String(att?.data || '')
          .trim()
          .replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
        if (
          ALLOWED_IMAGE_MIME_TYPES.has(mime) &&
          rawData.length > 0 &&
          rawData.length <= MAX_IMAGE_BASE64_LEN
        ) {
          contentBlocks.push({ type: 'image', mime_type: mime, data: rawData });
          attachedImagesCount += 1;
        }
      }
    }

    if (text) {
      if (recent.length === 1 && !isAssistant) {
        historyLines.push(text);
      } else {
        historyLines.push(`${isAssistant ? 'المساعد' : 'المستخدم'}: ${text}`);
      }
    }
  }

  const combinedText =
    historyLines.join('\n\n').trim() ||
    'راجع الصورة المرفقة وقدم توصية عملية واضحة باللغة العربية.';
  contentBlocks.push({ type: 'text', text: combinedText });
  return contentBlocks;
}

function classifyGeminiError(err: unknown): { status: number; code: string; message: string } {
  const raw = String((err as { message?: string })?.message || err || '').toLowerCase();
  const errStatus = Number((err as { status?: number })?.status || 0);

  if (errStatus === 401 || errStatus === 403 || raw.includes('api_key_invalid') || raw.includes('permission_denied')) {
    return {
      status: 502,
      code: 'AI_AUTH_ERROR',
      message: 'مفتاح خدمة المساعد الذكي غير صالح أو يحتاج مراجعة في إعدادات البيئة على Netlify.',
    };
  }
  if (errStatus === 429 || raw.includes('resource_exhausted') || raw.includes('quota') || raw.includes('rate limit')) {
    return {
      status: 429,
      code: 'AI_RATE_LIMITED',
      message: 'تم تجاوز الحد المؤقت لطلبات المساعد الذكي، يرجى المحاولة بعد قليل.',
    };
  }
  return {
    status: 502,
    code: 'AI_UPSTREAM_ERROR',
    message: 'تعذر الحصول على رد من المساعد الذكي حالياً، يرجى المحاولة مرة أخرى.',
  };
}

export default async function handler(req: Request): Promise<Response> {
  const corsHeaders = buildAllowedCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse(
      405,
      { success: false, code: 'METHOD_NOT_ALLOWED', error: 'طريقة الطلب غير مدعومة.' },
      corsHeaders
    );
  }

  const contentLength = Number(req.headers.get('content-length') || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return jsonResponse(
      413,
      { success: false, code: 'PAYLOAD_TOO_LARGE', error: 'حجم الرسالة أو المرفقات كبير جداً.' },
      corsHeaders
    );
  }

  const authHeader = req.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const bearerToken = match ? match[1].trim() : '';
  if (!bearerToken) {
    return jsonResponse(
      401,
      {
        success: false,
        code: 'ASSISTANT_UNAUTHORIZED',
        error: 'يرجى تسجيل الدخول بحسابك لتشغيل المساعد الذكي.',
      },
      corsHeaders
    );
  }

  const caller =
    verifyHmacSessionToken(bearerToken) || (await verifyFirebaseIdToken(bearerToken));
  if (!caller) {
    return jsonResponse(
      401,
      {
        success: false,
        code: 'ASSISTANT_UNAUTHORIZED',
        error: 'انتهت جلسة المصادقة أو غير مصرح بها، يرجى إعادة تسجيل الدخول.',
      },
      corsHeaders
    );
  }

  if (!checkRateLimit(caller.subjectId)) {
    return jsonResponse(
      429,
      {
        success: false,
        code: 'RATE_LIMITED',
        error: 'تم تجاوز الحد المؤقت للرسائل، يرجى الانتظار دقيقة ثم المحاولة.',
      },
      corsHeaders
    );
  }

  const geminiApiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!geminiApiKey) {
    return jsonResponse(
      503,
      {
        success: false,
        code: 'AI_SERVICE_UNCONFIGURED',
        error: 'خدمة المساعد الذكي غير مهيأة بعد؛ يرجى إضافة GEMINI_API_KEY في متغيرات البيئة على Netlify.',
      },
      corsHeaders
    );
  }

  let rawBodyText = '';
  try {
    rawBodyText = await req.text();
  } catch {
    return jsonResponse(
      400,
      { success: false, code: 'INVALID_BODY', error: 'تعذر قراءة بيانات الطلب.' },
      corsHeaders
    );
  }

  if (rawBodyText.length > MAX_BODY_BYTES) {
    return jsonResponse(
      413,
      { success: false, code: 'PAYLOAD_TOO_LARGE', error: 'حجم الطلب يتجاوز الحد المسموح.' },
      corsHeaders
    );
  }

  let parsedBody: {
    messages?: AssistantInputMessage[];
    workshopType?: string;
    shopContext?: ShopContextPayload;
    mode?: 'fast' | 'deep';
    focus?: AssistantFocusMode;
    stream?: boolean;
  };
  try {
    parsedBody = JSON.parse(rawBodyText);
  } catch {
    return jsonResponse(
      400,
      { success: false, code: 'INVALID_JSON', error: 'صيغة JSON غير صالحة.' },
      corsHeaders
    );
  }

  const messages = parsedBody?.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return jsonResponse(
      400,
      {
        success: false,
        code: 'ASSISTANT_EMPTY_MESSAGES',
        error: 'يجب توفير رسالة واحدة على الأقل لإجراء المحادثة.',
      },
      corsHeaders
    );
  }

  const effectiveMode: 'fast' | 'deep' = parsedBody.mode === 'deep' ? 'deep' : 'fast';
  const effectiveFocus: AssistantFocusMode =
    parsedBody.focus && VALID_FOCUS_MODES.has(parsedBody.focus) ? parsedBody.focus : 'general';

  const rawShopContext =
    parsedBody.shopContext && typeof parsedBody.shopContext === 'object'
      ? parsedBody.shopContext
      : undefined;

  const derivedRole: WorkshopRoleKey = caller.roleOverride;

  const lastUserMsg = [...messages]
    .reverse()
    .find((m) => m?.role !== 'assistant' && m?.role !== 'model');
  const lastUserText = lastUserMsg ? extractMessageText(lastUserMsg) : '';
  const hasImages = messages
    .slice(-MAX_MESSAGES)
    .some((m) => Array.isArray(m?.attachments) && m.attachments.length > 0);
  const routingPlan = analyzeKhayatPromptRouting(lastUserText, effectiveMode, hasImages);

  const sanitizedShopContext: ShopContextPayload = {
    name: rawShopContext?.name ? safeTruncateUnicode(rawShopContext.name, 80) : undefined,
    city: rawShopContext?.city ? safeTruncateUnicode(rawShopContext.city, 40) : undefined,
    role: derivedRole,
    liveStats: rawShopContext?.liveStats,
    analytics: rawShopContext?.analytics,
    matchedQueryContext: rawShopContext?.matchedQueryContext,
    recordsIndex: routingPlan.needsTools
      ? sanitizeShopRecordsIndex(rawShopContext?.recordsIndex, derivedRole)
      : undefined,
    uiContext: rawShopContext?.uiContext,
  };

  const systemInstruction = buildKhayatSystemInstruction(
    parsedBody.workshopType || 'thobe',
    sanitizedShopContext,
    effectiveMode,
    effectiveFocus,
    hasImages
  );

  const interactionInput = buildInteractionInput(messages);

  const url = new URL(req.url);
  const acceptHeader = req.headers.get('accept') || '';
  const isStream =
    url.searchParams.get('stream') === 'true' ||
    parsedBody.stream === true ||
    acceptHeader.includes('text/event-stream');

  const ai = new GoogleGenAI({
    apiKey: geminiApiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  if (isStream) {
    const encoder = new TextEncoder();
    const sseStream = new ReadableStream({
      async start(controller) {
        const sendEvent = (payload: Record<string, unknown> | '[DONE]') => {
          const chunk =
            payload === '[DONE]'
              ? 'data: [DONE]\n\n'
              : `data: ${JSON.stringify(payload)}\n\n`;
          controller.enqueue(encoder.encode(chunk));
        };

        try {
          sendEvent({ status: 'thinking' });
          const stream = await ai.interactions.create({
            model: 'gemini-helium',
            input: interactionInput,
            system_instruction: systemInstruction,
            generation_config: {
              thinking_level: effectiveMode === 'deep' ? 'medium' : 'low',
            },
            stream: true,
            store: false,
          });

          for await (const event of stream) {
            if (
              event.event_type === 'step.delta' &&
              event.delta.type === 'text' &&
              event.delta.text
            ) {
              sendEvent({ text: event.delta.text });
            }
          }
          sendEvent('[DONE]');
        } catch (err) {
          const classified = classifyGeminiError(err);
          sendEvent({ error: classified.message, code: classified.code });
          sendEvent('[DONE]');
        } finally {
          controller.close();
        }
      },
    });

    return new Response(sseStream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        ...corsHeaders,
      },
    });
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: interactionInput,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: effectiveMode === 'deep' ? 'medium' : 'low',
      },
      stream: false,
      store: false,
    });

    const reply = (interaction.output_text ?? '').trim();
    if (!reply) {
      return jsonResponse(
        502,
        {
          success: false,
          code: 'AI_EMPTY_REPLY',
          error: 'لم يُرجع المساعد الذكي نصاً هذه المرة، يرجى إعادة المحاولة.',
        },
        corsHeaders
      );
    }

    return jsonResponse(200, { success: true, reply }, corsHeaders);
  } catch (err) {
    const classified = classifyGeminiError(err);
    return jsonResponse(
      classified.status,
      { success: false, code: classified.code, error: classified.message },
      corsHeaders
    );
  }
}
