// Запросы к Gemini API прямо из браузера (бэкенда у игры нет).
// Ключ берётся из файла .env.local: VITE_GEMINI_API_KEY=...  (файл в .gitignore, в git не попадает).
import { SHAL } from '../config';

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

/** Ошибка с кодом причины, чтобы экран показал понятное сообщение */
export class GeminiError extends Error {
  constructor(public reason: 'nokey' | 'limit' | 'network' | 'blocked') {
    super(reason);
  }
}

const KEY = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) ?? '';

export const geminiReady = () => KEY.length > 0;

/** Отправить историю диалога и получить ответ модели (простой текст) */
export async function askGemini(system: string, history: ChatTurn[], signal?: AbortSignal): Promise<string> {
  if (!KEY) throw new GeminiError('nokey');
  let lastError = new GeminiError('network');
  // Пробуем модели по очереди: перегрузка или лимит у одной не должны ломать разговор
  for (const model of SHAL.models) {
    try {
      return await askModel(model, system, history, signal);
    } catch (e) {
      if (e instanceof GeminiError) lastError = e;
      if (signal?.aborted) break;
    }
  }
  throw lastError;
}

async function askModel(model: string, system: string, history: ChatTurn[], signal?: AbortSignal): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: history.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    generationConfig: {
      temperature: SHAL.temperature,
      maxOutputTokens: SHAL.maxOutputTokens,
      thinkingConfig: { thinkingLevel: SHAL.thinkingLevel },
    },
    safetySettings: [
      'HARM_CATEGORY_HARASSMENT',
      'HARM_CATEGORY_HATE_SPEECH',
      'HARM_CATEGORY_SEXUALLY_EXPLICIT',
      'HARM_CATEGORY_DANGEROUS_CONTENT',
    ].map((category) => ({ category, threshold: 'BLOCK_MEDIUM_AND_ABOVE' })),
  };

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    throw new GeminiError('network');
  }
  if (res.status === 429 || res.status === 503) throw new GeminiError('limit');
  if (!res.ok) throw new GeminiError('network');

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  };
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought)
    .map((p) => p.text ?? '')
    .join('')
    .replace(/[*_#`]/g, '') // на случай, если модель всё же вставит markdown
    .trim();
  if (!text) throw new GeminiError('blocked');
  return text;
}
