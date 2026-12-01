import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import {
  getBitFieldLocalizedLabel,
  getVariableLocalizedMeta,
  Language,
  TRANSLATIONS,
} from '../i18n/translations';
import { BinaryVariable, DecodedData } from '../types/binary';
import { bytesToBigInt, extractFirst10SortedNumbers } from '../utils/binaryCodec';

export type ExplanationStyle = 'didatico' | 'tecnico' | 'passo-a-passo';

interface GroundingSource {
  title: string;
  uri: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  notice?: string;
  sources?: GroundingSource[];
  queries?: string[];
}

interface SearchResult {
  query: string;
  answer: string;
  sources: GroundingSource[];
  queries: string[];
}

interface ChatbotDrawerProps {
  open: boolean;
  onClose: () => void;
  variable: BinaryVariable;
  decoded: DecodedData;
  pendingPrompt?: { id: number; prompt: string } | null;
  onConsumePendingPrompt?: () => void;
  lang: Language;
  streamLocked?: boolean;
  onLockStream?: () => void;
  onUnlockStream?: () => void;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((token, idx) => {
    if (!token) return null;
    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 mx-0.5 rounded bg-slate-200/70 dark:bg-slate-800 font-mono text-[11px] text-blue-700 dark:text-blue-300"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length >= 2) {
      return (
        <em key={idx} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

const CodeBlock: React.FC<{
  code: string;
  langTag?: string;
  copyLabel: string;
  copiedLabel: string;
  fallbackLang: string;
}> = ({ code, langTag, copyLabel, copiedLabel, fallbackLang }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard ignored
    }
  };

  return (
    <div className="my-2 rounded border border-slate-200 dark:border-slate-700/80 bg-slate-900 text-slate-100 overflow-hidden">
      <div className="px-2.5 py-1 bg-slate-800/90 border-b border-slate-700/70 flex items-center justify-between text-[10px] font-mono text-slate-400">
        <span>{langTag || fallbackLang}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? copiedLabel : copyLabel}</span>
        </button>
      </div>
      <pre className="p-2.5 text-[11px] font-mono overflow-x-auto leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
};

const MarkdownContent: React.FC<{
  content: string;
  copyLabel: string;
  copiedLabel: string;
  fallbackLang: string;
}> = ({ content, copyLabel, copiedLabel, fallbackLang }) => {
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2 text-xs leading-relaxed break-words">
      {parts.map((part, partIdx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const inner = part.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const langTag = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : '';
          const code =
            firstNewline !== -1 ? inner.slice(firstNewline + 1).replace(/\n$/, '') : inner;
          return (
            <CodeBlock
              key={partIdx}
              code={code}
              langTag={langTag}
              copyLabel={copyLabel}
              copiedLabel={copiedLabel}
              fallbackLang={fallbackLang}
            />
          );
        }

        const lines = part.split('\n');
        const blocks: React.ReactNode[] = [];
        let listItems: { ordered: boolean; text: string }[] = [];

        const flushList = (keyPrefix: string) => {
          if (listItems.length === 0) return;
          const isOrdered = listItems[0].ordered;
          const Tag = isOrdered ? 'ol' : 'ul';
          blocks.push(
            <Tag
              key={`${keyPrefix}-list-${blocks.length}`}
              className={`space-y-1 pl-4 ${isOrdered ? 'list-decimal' : 'list-disc'}`}
            >
              {listItems.map((item, idx) => (
                <li key={idx} className="text-slate-700 dark:text-slate-200">
                  {renderInlineMarkdown(item.text)}
                </li>
              ))}
            </Tag>
          );
          listItems = [];
        };

        lines.forEach((line, lineIdx) => {
          const trimmed = line.trim();
          const bulletMatch = /^[-*]\s+(.+)$/.exec(trimmed);
          const orderedMatch = /^\d+\.\s+(.+)$/.exec(trimmed);

          if (bulletMatch) {
            if (listItems.length > 0 && listItems[0].ordered) {
              flushList(`${partIdx}-${lineIdx}`);
            }
            listItems.push({ ordered: false, text: bulletMatch[1] });
            return;
          }

          if (orderedMatch) {
            if (listItems.length > 0 && !listItems[0].ordered) {
              flushList(`${partIdx}-${lineIdx}`);
            }
            listItems.push({ ordered: true, text: orderedMatch[1] });
            return;
          }

          flushList(`${partIdx}-${lineIdx}`);

          if (!trimmed) return;

          const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
          if (headingMatch) {
            blocks.push(
              <div
                key={`${partIdx}-h-${lineIdx}`}
                className="font-display font-semibold text-[13px] text-slate-900 dark:text-white pt-1"
              >
                {renderInlineMarkdown(headingMatch[2])}
              </div>
            );
            return;
          }

          blocks.push(
            <p key={`${partIdx}-p-${lineIdx}`} className="text-slate-800 dark:text-slate-100">
              {renderInlineMarkdown(line)}
            </p>
          );
        });

        flushList(`${partIdx}-end`);

        return <React.Fragment key={partIdx}>{blocks}</React.Fragment>;
      })}
    </div>
  );
};

export const ChatbotDrawer: React.FC<ChatbotDrawerProps> = ({
  open,
  onClose,
  variable,
  decoded,
  pendingPrompt,
  onConsumePendingPrompt,
  lang,
  streamLocked = false,
  onLockStream,
  onUnlockStream,
}) => {
  const t = TRANSLATIONS[lang];
  const [activeTab, setActiveTab] = useState<'chat' | 'search'>('chat');
  const [explanationStyle, setExplanationStyle] = useState<ExplanationStyle>('didatico');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [lastChatPrompt, setLastChatPrompt] = useState<string | null>(null);
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Direct Google Search tab state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
  const [searchConnected, setSearchConnected] = useState<boolean | null>(null);
  const [webOnline, setWebOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastHandledPendingIdRef = useRef<number | null>(null);

  const meta = useMemo(
    () => getVariableLocalizedMeta(variable.id, variable.name, variable.category, lang),
    [variable.id, variable.name, variable.category, lang]
  );

  const first10 = useMemo(() => extractFirst10SortedNumbers(variable), [variable]);

  const suggestedPrompts = useMemo(() => {
    const list: { label: string; prompt: string }[] = [
      {
        label: t.promptLabels.explainVar,
        prompt: t.explainPromptForVar(meta.name, decoded.hexPrefixed, decoded.bitCount),
      },
      {
        label: t.promptLabels.stepByStep,
        prompt: t.stepPromptForVar(
          decoded.binaryGrouped.slice(0, 64),
          decoded.hexPrefixed,
          decoded.unsignedStr,
          decoded.signedStr
        ),
      },
    ];

    if (variable.bitFields && variable.bitFields.length > 0 && variable.bitWidth !== 'bytes') {
      list.push({
        label: t.promptLabels.bitfields,
        prompt: t.bitfieldsPromptForVar(meta.name),
      });
    }

    if (decoded.float32) {
      list.push({
        label: t.promptLabels.float32,
        prompt: t.floatPromptForVar(decoded.float32.formatted),
      });
    }

    if (decoded.byteCount > 1) {
      list.push({
        label: t.promptLabels.endianness,
        prompt: t.endianPromptForVar(meta.name, decoded.bigEndianHex, decoded.littleEndianHex),
      });
    }

    if (decoded.ipv4 || decoded.colorHex) {
      list.push({
        label: decoded.ipv4 ? t.promptLabels.ipv4 : t.promptLabels.rgba,
        prompt: decoded.ipv4
          ? t.ipv4PromptForVar(meta.name, decoded.ipv4)
          : t.rgbaPromptForVar(meta.name, decoded.colorHex!),
      });
    }

    return list;
  }, [variable.bitFields, variable.bitWidth, decoded, meta.name, t]);

  useEffect(() => {
    const handleOnline = () => setWebOnline(true);
    const handleOffline = () => setWebOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const checkStatus = async () => {
    try {
      const [healthRes, searchRes] = await Promise.all([
        fetch('/api/health'),
        fetch('/api/search-status'),
      ]);
      const healthOk = healthRes.ok;
      const searchData = (await searchRes.json()) as { connected?: boolean };
      setSearchConnected(Boolean(healthOk && searchData.connected && webOnline));
    } catch {
      setSearchConnected(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    void checkStatus();
  }, [open, webOnline]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isStreaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const buildContextPayload = () => {
    const bitFields =
      variable.bitFields && variable.bitFields.length > 0 && variable.bitWidth !== 'bytes'
        ? variable.bitFields.map((field, idx) => {
            const width = field.msb - field.lsb + 1;
            const fullVal = bytesToBigInt(variable.bytes, variable.endianness);
            const mask = (1n << BigInt(width)) - 1n;
            const sliceVal = (fullVal >> BigInt(field.lsb)) & mask;
            return {
              label: getBitFieldLocalizedLabel(variable.id, idx, field.label, lang),
              range: field.msb === field.lsb ? `b${field.msb}` : `b${field.msb}..b${field.lsb}`,
              binary: `0b${sliceVal.toString(2).padStart(width, '0')}`,
              decimal: sliceVal.toString(10),
              hex: `0x${sliceVal.toString(16).toUpperCase()}`,
            };
          })
        : undefined;

    return {
      name: meta.name,
      category: meta.category,
      bitWidth: variable.bitWidth,
      byteCount: decoded.byteCount,
      endianness: variable.endianness,
      hexPrefixed: decoded.hexPrefixed,
      binaryGrouped: decoded.binaryGrouped.slice(0, 260),
      unsignedStr: decoded.unsignedStr,
      signedStr: decoded.signedStr,
      octalPrefixed: decoded.octalPrefixed,
      base64: decoded.base64.slice(0, 120),
      float32: decoded.float32?.formatted ?? null,
      float32Detail: decoded.float32
        ? {
            formatted: decoded.float32.formatted,
            sign: decoded.float32.sign,
            exponentBits: decoded.float32.exponentBits,
            exponentDecimal: decoded.float32.exponentDecimal,
            exponentUnbiased: decoded.float32.exponentUnbiased,
            mantissaBits: decoded.float32.mantissaBits,
          }
        : null,
      float64: decoded.float64?.formatted ?? null,
      utf8Text: decoded.utf8Text.slice(0, 160),
      ipv4: decoded.ipv4,
      colorHex: decoded.colorHex,
      bigEndianHex: decoded.bigEndianHex,
      bigEndianUint: decoded.bigEndianUint,
      littleEndianHex: decoded.littleEndianHex,
      littleEndianUint: decoded.littleEndianUint,
      onesCount: decoded.stats.onesCount,
      totalBits: decoded.stats.totalBits,
      densityPct: decoded.stats.densityPct,
      parity: decoded.stats.onesCount % 2 === 0 ? t.parityEven : t.parityOdd,
      msb: decoded.stats.msb,
      lsb: decoded.stats.lsb,
      bitFields,
      first10Numbers: first10,
    };
  };

  const fetchWithReconnect = async (
    url: string,
    init: RequestInit,
    retries = 1
  ): Promise<Response> => {
    if (!navigator.onLine) {
      throw new Error(t.offlineError);
    }
    try {
      return await fetch(url, init);
    } catch (err) {
      if ((err as Error).name === 'AbortError' || retries <= 0) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 500));
      return fetchWithReconnect(url, init, retries - 1);
    }
  };

  const sendMessage = async (
    rawText: string,
    overrideHistory?: ChatMessage[],
    overrideStyle?: ExplanationStyle
  ) => {
    const trimmed = rawText.trim();
    if (!trimmed || isStreaming) return;

    setActiveTab('chat');
    setError(null);
    setLastChatPrompt(trimmed);

    const baseMessages = overrideHistory ?? messages;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const modelMsgId = `m-${Date.now() + 1}`;
    const nextHistory = [...baseMessages, userMsg];

    setMessages([...nextHistory, { id: modelMsgId, role: 'model', text: '' }]);
    setInput('');
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetchWithReconnect('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          lang,
          useWebSearch,
          explanationStyle: overrideStyle ?? explanationStyle,
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          context: buildContextPayload(),
        }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || `HTTP ${response.status}`);
      }

      if (!response.body) {
        throw new Error(t.tempFetchError);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const evt of events) {
          const line = evt.split('\n').find((l) => l.startsWith('data: '));
          if (!line) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;
          const parsed = JSON.parse(jsonStr) as {
            type?: string;
            text?: string;
            error?: string;
            sources?: GroundingSource[];
            queries?: string[];
          };

          if (parsed.type === 'delta' && parsed.text) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === modelMsgId ? { ...m, text: m.text + parsed.text } : m
              )
            );
          } else if (parsed.type === 'notice' && parsed.text) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === modelMsgId ? { ...m, notice: parsed.text } : m
              )
            );
          } else if (parsed.type === 'sources') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === modelMsgId
                  ? {
                      ...m,
                      sources: parsed.sources ?? [],
                      queries: parsed.queries ?? [],
                    }
                  : m
              )
            );
          } else if (parsed.type === 'error') {
            throw new Error(parsed.error || t.tempFetchError);
          }
        }
      }
      setSearchConnected(true);
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      const raw = err instanceof Error ? err.message : '';
      const msg =
        raw === 'Failed to fetch' ? t.tempFetchError : raw || t.tempFetchError;
      setError(msg);
      setMessages((prev) =>
        prev.filter((m) => !(m.id === modelMsgId && m.text.length === 0))
      );
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  useEffect(() => {
    if (!open || !pendingPrompt) return;
    if (lastHandledPendingIdRef.current === pendingPrompt.id) return;
    lastHandledPendingIdRef.current = pendingPrompt.id;
    onConsumePendingPrompt?.();
    if (!isStreaming) {
      void sendMessage(pendingPrompt.prompt);
    }
  }, [open, pendingPrompt, isStreaming, onConsumePendingPrompt]);

  if (!open) return null;

  const handleSort10AndLock = () => {
    onLockStream?.();
    void sendMessage(
      t.sorted10ChatPrompt(meta.name, first10.original, first10.sorted),
      undefined,
      'passo-a-passo'
    );
  };

  const handleRetryChat = () => {
    if (!lastChatPrompt || isStreaming) return;
    const withoutTrailingFailedUser =
      messages.length > 0 && messages[messages.length - 1].role === 'user'
        ? messages.slice(0, -1)
        : messages;
    void sendMessage(lastChatPrompt, withoutTrailingFailedUser);
  };

  const runGoogleSearch = async (queryText: string) => {
    const q = queryText.trim();
    if (!q || searchLoading) return;

    setSearchError(null);
    setSearchLoading(true);
    setSearchQuery(q);

    try {
      const response = await fetchWithReconnect('/api/google-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang,
          query: q,
          context: buildContextPayload(),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        answer?: string;
        sources?: GroundingSource[];
        queries?: string[];
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}`);
      }
      setSearchResult({
        query: q,
        answer: data.answer ?? '',
        sources: data.sources ?? [],
        queries: data.queries ?? [],
      });
      setSearchConnected(true);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setSearchError(
        raw === 'Failed to fetch' ? t.tempFetchError : raw || t.tempFetchError
      );
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void runGoogleSearch(searchQuery);
  };

  const handleClear = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setMessages([]);
    setError(null);
    setLastChatPrompt(null);
  };

  return (
    <section
      aria-label={t.chatAria}
      className="fixed inset-y-0 right-0 z-50 w-full max-w-[460px] flex flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131D] shadow-2xl"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-md bg-blue-600/10 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {t.chatTitle}
            </h2>
            <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
              {meta.name} · {decoded.hexPrefixed} · {decoded.bitCount}b
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {activeTab === 'chat' && messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              title={t.newChatTitle}
              aria-label={t.newChatTitle}
              className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title={t.closePanelTitle}
            aria-label={t.closePanelTitle}
            className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Tabs + Explanation Style / Web Search */}
      <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111724] space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label={t.chatTitle}
            className="inline-flex rounded border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0F17] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chat'}
              onClick={() => setActiveTab('chat')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                activeTab === 'chat'
                  ? 'bg-white dark:bg-[#1E293B] text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {t.chatTabExplain}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'search'}
              onClick={() => setActiveTab('search')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                activeTab === 'search'
                  ? 'bg-white dark:bg-[#1E293B] text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {t.chatTabSearch}
            </button>
          </div>

          {activeTab === 'chat' ? (
            <button
              type="button"
              role="switch"
              aria-checked={useWebSearch}
              onClick={() => setUseWebSearch((v) => !v)}
              title={t.webSearchToggleTitle}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                useWebSearch
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141B29] text-slate-600 dark:text-slate-300'
              }`}
            >
              <Globe className="w-3 h-3" aria-hidden="true" />
              <span>{useWebSearch ? t.webOn : t.webOff}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void checkStatus()}
              className="text-[11px] font-mono text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap"
            >
              {!webOnline
                ? t.statusOffline
                : searchConnected === false
                  ? t.statusReconnect
                  : t.statusConnected}
            </button>
          )}
        </div>

        {activeTab === 'chat' && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {t.styleLabel}
            </span>
            <div
              role="group"
              aria-label={t.styleLabel}
              className="inline-flex flex-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0F17] p-0.5"
            >
              {(
                [
                  { id: 'didatico', label: t.styleDidactic },
                  { id: 'passo-a-passo', label: t.styleStepByStep },
                  { id: 'tecnico', label: t.styleTechnical },
                ] as { id: ExplanationStyle; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setExplanationStyle(opt.id)}
                  className={`flex-1 px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                    explanationStyle === opt.id
                      ? 'bg-white dark:bg-[#1E293B] text-blue-600 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* TAB 1: Explanation Chatbot */}
      {activeTab === 'chat' && (
        <>
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3.5">
            {/* Stream Locked Status Banner inside Chat */}
            {streamLocked && (
              <div className="p-2.5 rounded-md border border-amber-300/80 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/30 flex items-center justify-between gap-2 text-[11px] text-amber-800 dark:text-amber-200">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="leading-snug">{t.streamLockedNotice}</span>
                </div>
                {onUnlockStream && (
                  <button
                    type="button"
                    onClick={onUnlockStream}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-400/70 dark:border-amber-700 bg-white dark:bg-[#141B29] text-amber-800 dark:text-amber-200 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 font-medium whitespace-nowrap shrink-0"
                  >
                    <Unlock className="w-3 h-3" aria-hidden="true" />
                    <span>{t.unlockStreamBtn}</span>
                  </button>
                )}
              </div>
            )}

            {messages.length === 0 ? (
              <div className="space-y-3.5">
                <div className="p-3 rounded-md border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-blue-800 dark:text-blue-300">
                      {t.readyToExplain}
                    </span>
                    <span className="text-[10px] font-mono text-blue-700/80 dark:text-blue-400">
                      {variable.endianness === 'big' ? 'Big-Endian' : 'Little-Endian'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums">
                    <div className="px-2 py-1 rounded bg-white/80 dark:bg-[#0B0F17]/80 border border-blue-100 dark:border-slate-800">
                      <span className="block text-[10px] font-sans text-slate-400">Hex</span>
                      <span className="text-slate-800 dark:text-slate-100 truncate block">
                        {decoded.hexPrefixed}
                      </span>
                    </div>
                    <div className="px-2 py-1 rounded bg-white/80 dark:bg-[#0B0F17]/80 border border-blue-100 dark:border-slate-800">
                      <span className="block text-[10px] font-sans text-slate-400">Decimal</span>
                      <span className="text-slate-800 dark:text-slate-100 truncate block">
                        {decoded.unsignedStr}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void sendMessage(suggestedPrompts[0].prompt)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.explainNowBtn(meta.name)}</span>
                  </button>
                </div>

                {/* First 10 Numbers Ascending Sort & Stream Lock Card */}
                <div className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#141B29] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {t.sorted10Title}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      {first10.source === 'history'
                        ? t.sorted10SourceHistory
                        : t.sorted10SourceBytes}
                    </span>
                  </div>
                  <div className="space-y-1 text-[11px] font-mono tabular-nums">
                    <div className="text-slate-500 dark:text-slate-400 break-all">
                      <span className="font-sans font-medium">{t.originalOrderLabel}: </span>
                      [{first10.original.join(', ')}]
                    </div>
                    <div className="text-blue-700 dark:text-blue-300 font-semibold break-all">
                      <span className="font-sans font-medium">{t.ascendingOrderLabel}: </span>
                      [{first10.sorted.join(', ')}]
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSort10AndLock}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-blue-500/50 bg-white dark:bg-[#0B0F17] text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.sort10AndLockBtn}</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {t.chooseFocusLabel}
                  </p>
                  <div className="space-y-1.5">
                    {suggestedPrompts.slice(1).map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => void sendMessage(item.prompt)}
                        className="w-full text-left px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#141B29] text-slate-700 dark:text-slate-200 hover:border-blue-500/60 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {t.chatEmptyHint}
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 mb-1">
                      {isUser ? t.youLabel : t.tutorLabel}
                    </span>

                    {!isUser && msg.notice && (
                      <div className="mb-1.5 max-w-[94%] px-2.5 py-1.5 rounded border border-amber-300/80 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/30 text-[11px] text-amber-800 dark:text-amber-200">
                        {msg.notice}
                      </div>
                    )}

                    <div
                      className={`max-w-[95%] rounded-md px-3 py-2.5 text-xs leading-relaxed ${
                        isUser
                          ? 'bg-blue-600 text-white whitespace-pre-wrap break-words'
                          : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#141B29] text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {isUser ? (
                        msg.text
                      ) : msg.text ? (
                        <MarkdownContent
                          content={msg.text}
                          copyLabel={t.copyLabel}
                          copiedLabel={t.copiedLabel}
                          fallbackLang={t.codeBlockFallbackLang}
                        />
                      ) : isStreaming ? (
                        <span className="text-slate-500 dark:text-slate-400">
                          {t.preparingExplanation}
                        </span>
                      ) : null}
                    </div>

                    {!isUser && msg.sources && msg.sources.length > 0 && (
                      <div className="mt-1.5 max-w-[95%] space-y-1">
                        <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                          {t.consultedSources}
                        </div>
                        <div className="flex flex-col gap-1">
                          {msg.sources.slice(0, 6).map((src) => (
                            <a
                              key={src.uri}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-[11px] text-blue-600 dark:text-blue-400 hover:underline truncate"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{src.title}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {error && (
              <div
                role="alert"
                className="p-3 rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300 space-y-2"
              >
                <p>{error}</p>
                {lastChatPrompt && (
                  <button
                    type="button"
                    onClick={handleRetryChat}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded border border-rose-300 dark:border-rose-700 bg-white dark:bg-[#141B29] text-rose-700 dark:text-rose-200 hover:bg-rose-100/70 dark:hover:bg-rose-900/40"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>{t.retryBtn}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Quick follow-up chips when chatting */}
          {messages.length > 0 && !isStreaming && (
            <div className="px-3 py-1.5 border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-50/40 dark:bg-[#0D121C] flex items-center gap-1.5 overflow-x-auto shrink-0">
              <button
                type="button"
                onClick={handleSort10AndLock}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border border-blue-500/40 bg-blue-50/60 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 hover:bg-blue-100/70 dark:hover:bg-blue-900/40 whitespace-nowrap shrink-0"
              >
                <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                <span>{t.sort10AndLockBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => void sendMessage(suggestedPrompts[0].prompt)}
                className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B29] text-slate-700 dark:text-slate-300 hover:border-blue-500/60 whitespace-nowrap shrink-0"
              >
                {t.chipExplainCurrent}
              </button>
              <button
                type="button"
                onClick={() =>
                  void sendMessage(t.chipPracticalPrompt, undefined, 'didatico')
                }
                className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B29] text-slate-700 dark:text-slate-300 hover:border-blue-500/60 whitespace-nowrap shrink-0"
              >
                {t.chipPracticalExample}
              </button>
              <button
                type="button"
                onClick={() =>
                  void sendMessage(suggestedPrompts[1].prompt, undefined, 'passo-a-passo')
                }
                className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B29] text-slate-700 dark:text-slate-300 hover:border-blue-500/60 whitespace-nowrap shrink-0"
              >
                {t.chipStepByStep}
              </button>
            </div>
          )}

          <form
            onSubmit={handleSubmitChat}
            className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0B0F17] shrink-0"
          >
            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage(input);
                  }
                }}
                placeholder={t.chatInputPlaceholder}
                aria-label={t.chatInputAria}
                className="flex-1 resize-none px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B29] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              />
              <button
                type="submit"
                disabled={isStreaming || !input.trim()}
                aria-label={t.sendAria}
                className="h-9 px-3 rounded-md bg-blue-600 hover:bg-blue-700 disabled:opacity-45 disabled:pointer-events-none text-white flex items-center justify-center transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </>
      )}

      {/* TAB 2: Direct Google Search */}
      {activeTab === 'search' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <form
            onSubmit={handleSubmitSearch}
            className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0"
          >
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchInputPlaceholder}
                  aria-label={t.searchInputAria}
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B29] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                />
              </div>
              <button
                type="submit"
                disabled={searchLoading || !searchQuery.trim()}
                className="px-3 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 disabled:opacity-45 text-white whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                {searchLoading ? t.searchingBtn : t.searchBtn}
              </button>
            </div>

            <button
              type="button"
              disabled={searchLoading}
              onClick={() =>
                void runGoogleSearch(
                  t.searchVarPrompt(meta.name, decoded.hexPrefixed, decoded.bitCount)
                )
              }
              className="w-full text-left px-2.5 py-1.5 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#141B29] text-slate-700 dark:text-slate-300 hover:border-blue-500/60 transition-colors truncate"
            >
              {t.searchActiveVarBtn(meta.name, decoded.hexPrefixed)}
            </button>
          </form>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {searchLoading && (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {t.searchingStatus}
              </div>
            )}

            {searchError && (
              <div
                role="alert"
                className="p-3 rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300 space-y-2.5"
              >
                <p>{searchError}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => void runGoogleSearch(searchQuery)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded border border-rose-300 dark:border-rose-700 bg-white dark:bg-[#141B29] text-rose-700 dark:text-rose-200 hover:bg-rose-100/70 dark:hover:bg-rose-900/40"
                    >
                      <RefreshCw className="w-3 h-3" aria-hidden="true" />
                      <span>{t.retryBtn}</span>
                    </button>
                  )}
                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('chat');
                        void sendMessage(searchQuery);
                      }}
                      className="px-2.5 py-1 text-[11px] font-medium rounded bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      {t.explainInChatBtn}
                    </button>
                  )}
                </div>
              </div>
            )}

            {!searchLoading && searchResult && (
              <div className="space-y-3">
                {searchResult.queries.length > 0 && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {t.searchQueriesLabel} {searchResult.queries.join(' · ')}
                  </div>
                )}

                <div className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#141B29] text-slate-800 dark:text-slate-100">
                  <MarkdownContent
                    content={searchResult.answer}
                    copyLabel={t.copyLabel}
                    copiedLabel={t.copiedLabel}
                    fallbackLang={t.codeBlockFallbackLang}
                  />
                </div>

                {searchResult.sources.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      {t.searchResultsLabel(searchResult.sources.length)}
                    </div>
                    <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
                      {searchResult.sources.map((src) => (
                        <a
                          key={src.uri}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs bg-white dark:bg-[#0B0F17] hover:bg-slate-50 dark:hover:bg-slate-800/40 text-blue-600 dark:text-blue-400 transition-colors"
                        >
                          <span className="truncate">{src.title}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {!searchLoading && !searchResult && !searchError && (
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {t.searchEmptyHint}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
