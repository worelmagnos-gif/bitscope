import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, type GenerateContentResponse } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface ChatMessageInput {
  role: 'user' | 'model';
  text: string;
}

type ExplanationStyle = 'didatico' | 'tecnico' | 'passo-a-passo';
type SupportedLang = 'pt' | 'en' | 'es';

interface BitFieldContextSnapshot {
  label: string;
  range: string;
  binary: string;
  decimal: string;
  hex: string;
}

interface BinaryContextSnapshot {
  name: string;
  category: string;
  bitWidth: string | number;
  byteCount?: number;
  endianness: string;
  hexPrefixed: string;
  binaryGrouped: string;
  unsignedStr: string;
  signedStr: string;
  octalPrefixed?: string;
  base64?: string;
  float32?: string | null;
  float32Detail?: {
    formatted: string;
    sign: number;
    exponentBits: string;
    exponentDecimal: number;
    exponentUnbiased: number;
    mantissaBits: string;
  } | null;
  float64?: string | null;
  utf8Text: string;
  ipv4?: string | null;
  colorHex?: string | null;
  bigEndianHex?: string;
  bigEndianUint?: string;
  littleEndianHex?: string;
  littleEndianUint?: string;
  onesCount: number;
  totalBits: number;
  densityPct?: number;
  parity: string;
  msb?: number;
  lsb?: number;
  bitFields?: BitFieldContextSnapshot[];
  first10Numbers?: {
    original: number[];
    sorted: number[];
    source: string;
  };
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractStatusCode(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  if (msg.includes('503') || msg.includes('UNAVAILABLE')) return 503;
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) return 403;
  if (msg.includes('400') || msg.includes('API_KEY_INVALID')) return 400;
  if (msg.includes('404') || msg.includes('NOT_FOUND')) return 404;
  return 500;
}

function isTransientError(err: unknown): boolean {
  const code = extractStatusCode(err);
  return code === 503 || code === 429;
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= maxRetries || !isTransientError(err)) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      attempt += 1;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

function formatGeminiError(err: unknown, lang: SupportedLang = 'pt'): string {
  const rawMsg =
    err instanceof Error
      ? err.message
      : lang === 'en'
        ? 'Failed to query Gemini model.'
        : lang === 'es'
          ? 'Error al consultar el modelo Gemini.'
          : 'Falha ao consultar o modelo Gemini.';
  const code = extractStatusCode(err);
  if (code === 403 || code === 400) {
    return lang === 'en'
      ? 'Gemini API authentication error. Check your key in Settings > Secrets.'
      : lang === 'es'
        ? 'Error de autenticación con la API Gemini. Verifica la clave en Settings > Secrets.'
        : 'Erro de autenticação com a API Gemini. Verifique a chave configurada em Settings > Secrets.';
  }
  if (code === 429) {
    return lang === 'en'
      ? 'Rate limit reached (429). Wait a moment or select a billing-enabled key in Settings > Secrets.'
      : lang === 'es'
        ? 'Límite de solicitudes alcanzado (429). Espera unos instantes o selecciona una clave con facturación en Settings > Secrets.'
        : 'Limite de requisições atingido (429). Aguarde alguns instantes ou selecione uma chave com faturamento habilitado em Settings > Secrets.';
  }
  if (code === 503) {
    return lang === 'en'
      ? 'Gemini service is temporarily overloaded (503). Try again in a few seconds.'
      : lang === 'es'
        ? 'El servicio Gemini está temporalmente sobrecargado (503). Intenta de nuevo en unos segundos.'
        : 'O serviço Gemini está temporariamente sobrecarregado (503). Tente novamente em alguns segundos.';
  }
  if (code === 404) {
    return lang === 'en'
      ? 'Requested model not found. Check model configuration.'
      : lang === 'es'
        ? 'Modelo solicitado no encontrado. Verifica la configuración del modelo.'
        : 'Modelo solicitado não encontrado. Verifique a configuração do modelo.';
  }
  return rawMsg;
}

function getStyleInstruction(style?: ExplanationStyle, lang: SupportedLang = 'pt'): string {
  if (lang === 'en') {
    if (style === 'passo-a-passo') {
      return 'Explanation mode: STEP-BY-STEP MATH. Show each calculation explicitly (2^n positional weights, binary addition, two\'s complement, biased-127 exponent, or hex nibble conversion) in numbered steps.';
    }
    if (style === 'tecnico') {
      return 'Explanation mode: TECHNICAL / ENGINEERING. Be concise and thorough, covering memory layout, bitmasks, shifts, endianness, registers, and short C/TypeScript snippets when helpful.';
    }
    return 'Explanation mode: DIDACTIC / NATURAL LANGUAGE. Explain clearly for learners or reviewers, translating bits into human meaning with brief analogies and minimal jargon.';
  }
  if (lang === 'es') {
    if (style === 'passo-a-passo') {
      return 'Modo de explicación: PASO A PASO MATEMÁTICO. Muestra explícitamente cada cálculo (pesos posicionales 2^n, suma binaria, complemento a 2, exponente con sesgo 127 o conversión hexadecimal por nibble) en pasos numerados.';
    }
    if (style === 'tecnico') {
      return 'Modo de explicación: TÉCNICO / INGENIERÍA. Sé objetivo y profundo, abordando arquitectura de memoria, máscaras de bits, desplazamientos, endianness, registros y fragmentos breves de C/TypeScript cuando sea útil.';
    }
    return 'Modo de explicación: DIDÁCTICO / LENGUAJE NATURAL. Explica con claridad traduciendo los bits a significado humano, con analogías breves y sin jerga innecesaria.';
  }
  if (style === 'passo-a-passo') {
    return 'Modo de explicação: PASSO A PASSO MATEMÁTICO. Mostre explicitamente cada cálculo (pesos posicionais 2^n, soma binária, complemento de 2, expoente com viés de 127 ou conversão hexadecimal por nibble) de forma numerada e fácil de conferir.';
  }
  if (style === 'tecnico') {
    return 'Modo de explicação: TÉCNICO / ENGENHARIA. Seja objetivo e aprofundado, abordando arquitetura de memória, máscaras bit a bit, shifts, endianness, registradores e trechos curtos de código (C/TypeScript) quando relevante.';
  }
  return 'Modo de explicação: DIDÁTICO / LINGUAGEM NATURAL. Explique com clareza para quem está aprendendo ou revisando, traduzindo os bits em significado humano, usando analogias breves e evitando jargões desnecessários sem perder precisão.';
}

function buildSystemInstruction(
  context?: BinaryContextSnapshot,
  explanationStyle?: ExplanationStyle,
  lang: SupportedLang = 'pt'
): string {
  const languageRule =
    lang === 'en'
      ? 'Always respond strictly in English using clean Markdown (short headings, lists, and `monospace` inline/code blocks for binary and hex values).'
      : lang === 'es'
        ? 'Responde siempre estrictamente en español usando formato Markdown limpio (títulos breves, listas y bloques/fragmentos `monoespaciados` para valores binarios y hexadecimales).'
        : 'Responda sempre em português do Brasil, usando formatação Markdown limpa (títulos curtos, listas e blocos/trechos `monoespaçados` para valores binários e hexadecimais).';

  const base = [
    lang === 'en'
      ? 'You are the BitScope Explanation Chatbot, an expert tutor in binary representation, computer architecture, bitwise operations, IEEE-754, endianness, ASCII/UTF-8, protocols, and hardware registers.'
      : lang === 'es'
        ? 'Eres el Chatbot de Explicación de BitScope, un tutor especialista en representación binaria, arquitectura de computadoras, operaciones bit a bit, IEEE-754, endianness, ASCII/UTF-8, protocolos y registros.'
        : 'Você é o Chatbot de Explicação do BitScope, um tutor e especialista em representação binária, arquitetura de computadores, operações bit a bit, IEEE-754, endianness, ASCII/UTF-8, protocolos e registradores.',
    getStyleInstruction(explanationStyle, lang),
    lang === 'en'
      ? 'When Google Search is active, use up-to-date web sources for specs, datasheets, RFCs, and standards.'
      : lang === 'es'
        ? 'Cuando Google Search esté activo, utiliza fuentes web actualizadas para documentación técnica, hojas de datos, RFCs y estándares.'
        : 'Quando a Pesquisa Google (googleSearch) estiver ativa, utilize fontes atualizadas da web para documentações técnicas, datasheets, RFCs e padrões.',
    languageRule,
    lang === 'en'
      ? 'When explaining bits, use clear notation (`0x...`, `0b...`, `b0` as LSB) and tie directly to the live variable below.'
      : lang === 'es'
        ? 'Al explicar bits, usa notación clara (`0x...`, `0b...`, `b0` como LSB) y relaciónalo directamente con los datos reales de la variable siguiente.'
        : 'Quando explicar bits, use notação clara (ex: `0x...`, `0b...`, `b0` como LSB) e relacione diretamente com os dados reais da variável abaixo.',
  ];

  if (context) {
    base.push(
      '',
      'Live binary variable context:',
      `- Name: ${context.name} (${context.category})`,
      `- Width: ${context.bitWidth === 'bytes' ? `${context.totalBits} bits (${context.byteCount ?? Math.ceil(context.totalBits / 8)} bytes buffer)` : `${context.bitWidth} bits`}`,
      `- Endianness: ${context.endianness === 'big' ? 'Big-Endian' : 'Little-Endian'}`,
      `- Hex: ${context.hexPrefixed}`,
      `- Binary: ${context.binaryGrouped}`,
      `- Unsigned: ${context.unsignedStr} | Signed (2s Comp): ${context.signedStr}`,
      context.octalPrefixed ? `- Octal: ${context.octalPrefixed}` : '',
      context.base64 ? `- Base64: ${context.base64}` : '',
      context.float32Detail
        ? `- Float32 IEEE-754: ${context.float32Detail.formatted} (Sign=${context.float32Detail.sign}, Exponent=${context.float32Detail.exponentBits} [${context.float32Detail.exponentDecimal}, unbiased=${context.float32Detail.exponentUnbiased}], Mantissa=${context.float32Detail.mantissaBits})`
        : context.float32
          ? `- Float32 IEEE-754: ${context.float32}`
          : '',
      context.float64 ? `- Float64 IEEE-754: ${context.float64}` : '',
      `- UTF-8/ASCII: ${context.utf8Text}`,
      context.ipv4 ? `- IPv4: ${context.ipv4}` : '',
      context.colorHex ? `- RGBA Color: ${context.colorHex}` : '',
      context.bigEndianHex && context.littleEndianHex
        ? `- Endianness comparison: Big-Endian=${context.bigEndianHex} (${context.bigEndianUint ?? ''}) vs Little-Endian=${context.littleEndianHex} (${context.littleEndianUint ?? ''})`
        : '',
      `- Stats: ${context.onesCount}/${context.totalBits} ones${typeof context.densityPct === 'number' ? ` (${context.densityPct}%)` : ''} · Parity ${context.parity}${typeof context.msb === 'number' && typeof context.lsb === 'number' ? ` · MSB=${context.msb}, LSB=${context.lsb}` : ''}`
    );

    if (context.bitFields && context.bitFields.length > 0) {
      base.push('- Mapped bit fields:');
      for (const f of context.bitFields) {
        base.push(`  * ${f.range} "${f.label}": ${f.binary} (dec ${f.decimal}, ${f.hex})`);
      }
    }

    if (context.first10Numbers && context.first10Numbers.original.length > 0) {
      base.push(
        `- First 10 numbers (${context.first10Numbers.source}): original=[${context.first10Numbers.original.join(', ')}] | sorted_ascending=[${context.first10Numbers.sorted.join(', ')}]`
      );
    }
  }

  return base.filter(Boolean).join('\n');
}

function containsUrl(text: string): boolean {
  return /https?:\/\/\S+/i.test(text);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  app.get('/api/search-status', (_req, res) => {
    res.json({
      connected: Boolean(process.env.GEMINI_API_KEY),
      tool: 'googleSearch',
      model: 'gemini-4-hydrogen',
    });
  });

  app.post('/api/google-search', async (req, res) => {
    const body = req.body as {
      query?: string;
      context?: BinaryContextSnapshot;
      lang?: SupportedLang;
    };
    const lang: SupportedLang =
      body?.lang === 'en' || body?.lang === 'es' ? body.lang : 'pt';
    const query = body?.query?.trim();
    if (!query) {
      res.status(400).json({
        error:
          lang === 'en'
            ? 'Enter a search term or question for Google Search.'
            : lang === 'es'
              ? 'Ingresa un término o pregunta para buscar en Google.'
              : 'Digite um termo ou pergunta para pesquisar no Google.',
      });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch (err) {
      res.status(500).json({ error: formatGeminiError(err, lang) });
      return;
    }

    const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
    let lastErr: unknown = null;

    for (const model of modelsToTry) {
      try {
        const response = await withRetry(
          () =>
            ai.models.generateContent({
              model,
              contents: query,
              config: {
                systemInstruction: buildSystemInstruction(body.context, 'tecnico', lang),
                tools: [{ googleSearch: {} }],
              },
            }),
          1
        );

        const meta = response.candidates?.[0]?.groundingMetadata;
        const sourceMap = new Map<string, { title: string; uri: string }>();
        if (meta?.groundingChunks) {
          for (const gc of meta.groundingChunks) {
            const uri = gc.web?.uri;
            if (uri && !sourceMap.has(uri)) {
              sourceMap.set(uri, {
                uri,
                title: gc.web?.title || uri,
              });
            }
          }
        }

        res.json({
          answer: response.text ?? '',
          sources: Array.from(sourceMap.values()),
          queries: meta?.webSearchQueries ?? [],
          model,
        });
        return;
      } catch (err) {
        lastErr = err;
        if (!isTransientError(err)) break;
      }
    }

    const status = extractStatusCode(lastErr);
    res.status(status >= 400 && status < 600 ? status : 502).json({
      error: formatGeminiError(lastErr, lang),
      code: status,
    });
  });

  app.post('/api/chat', async (req, res) => {
    const body = req.body as {
      messages?: ChatMessageInput[];
      context?: BinaryContextSnapshot;
      useWebSearch?: boolean;
      explanationStyle?: ExplanationStyle;
      lang?: SupportedLang;
    };

    const lang: SupportedLang =
      body?.lang === 'en' || body?.lang === 'es' ? body.lang : 'pt';
    const messages = Array.isArray(body?.messages) ? body.messages : [];
    const latest = messages[messages.length - 1];
    const useWebSearch = body?.useWebSearch === true;
    const explanationStyle = body?.explanationStyle ?? 'didatico';

    if (!latest || latest.role !== 'user' || !latest.text?.trim()) {
      res.status(400).json({
        error:
          lang === 'en'
            ? 'Send a valid chat message.'
            : lang === 'es'
              ? 'Envía un mensaje válido para el chat.'
              : 'Envie uma mensagem válida para o chat.',
      });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch (err) {
      res.status(500).json({ error: formatGeminiError(err, lang) });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    const history = messages
      .slice(0, -1)
      .filter((m) => (m.role === 'user' || m.role === 'model') && typeof m.text === 'string' && m.text.trim().length > 0)
      .map((m) => ({
        role: m.role,
        parts: [{ text: m.text.trim() }],
      }));

    const buildTools = () => {
      if (!useWebSearch) return undefined;
      return containsUrl(latest.text)
        ? [{ googleSearch: {} }, { urlContext: {} }]
        : [{ googleSearch: {} }];
    };

    const runChatStream = async (model: string, withSearchTools: boolean) => {
      const tools = withSearchTools ? buildTools() : undefined;
      const chat = ai.chats.create({
        model,
        history,
        config: {
          systemInstruction: buildSystemInstruction(body.context, explanationStyle, lang),
          ...(tools ? { tools } : {}),
        },
      });
      return chat.sendMessageStream({
        message: latest.text.trim(),
      });
    };

    try {
      let stream: AsyncGenerator<GenerateContentResponse, unknown, unknown>;
      try {
        stream = await withRetry(
          () => runChatStream('gemini-4-hydrogen', useWebSearch),
          1
        );
      } catch (primaryErr) {
        if (useWebSearch && isTransientError(primaryErr)) {
          sendEvent({
            type: 'notice',
            text:
              lang === 'en'
                ? 'Google Search hit a temporary quota limit (429). Responding directly with Gemini.'
                : lang === 'es'
                  ? 'Google Search alcanzó un límite temporal de cuota (429). Respondiendo directamente con Gemini.'
                  : 'Pesquisa Google atingiu limite temporário de cota (429). Respondendo diretamente com o modelo Gemini.',
          });
          try {
            stream = await withRetry(
              () => runChatStream('gemini-4-hydrogen', false),
              1
            );
          } catch (secondaryErr) {
            if (isTransientError(secondaryErr)) {
              stream = await withRetry(
                () => runChatStream('gemini-3.1-flash-lite', false),
                1
              );
            } else {
              throw secondaryErr;
            }
          }
        } else if (isTransientError(primaryErr)) {
          stream = await withRetry(
            () => runChatStream('gemini-3.1-flash-lite', false),
            1
          );
        } else {
          throw primaryErr;
        }
      }

      const sourceMap = new Map<string, { title: string; uri: string }>();
      const querySet = new Set<string>();

      for await (const chunk of stream) {
        const c = chunk as GenerateContentResponse;
        if (c.text) {
          sendEvent({ type: 'delta', text: c.text });
        }
        const meta = c.candidates?.[0]?.groundingMetadata;
        if (meta?.webSearchQueries) {
          for (const q of meta.webSearchQueries) {
            if (q) querySet.add(q);
          }
        }
        if (meta?.groundingChunks) {
          for (const gc of meta.groundingChunks) {
            const uri = gc.web?.uri;
            if (uri && !sourceMap.has(uri)) {
              sourceMap.set(uri, {
                uri,
                title: gc.web?.title || uri,
              });
            }
          }
        }
      }

      if (sourceMap.size > 0 || querySet.size > 0) {
        sendEvent({
          type: 'sources',
          sources: Array.from(sourceMap.values()),
          queries: Array.from(querySet),
        });
      }

      sendEvent({ type: 'done' });
      res.end();
    } catch (err) {
      sendEvent({ type: 'error', error: formatGeminiError(err, lang) });
      res.end();
    }
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        ws: { server: httpServer },
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`BitScope server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
