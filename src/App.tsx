import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  FileDown,
  Lock,
  MessageSquare,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sun,
  Unlock,
} from 'lucide-react';
import { BitMatrix } from './components/BitMatrix';
import { ChatbotDrawer } from './components/ChatbotDrawer';
import { InterpretationsPanel } from './components/InterpretationsPanel';
import { LiveInputsBar } from './components/LiveInputsBar';
import { LiveOscilloscope } from './components/LiveOscilloscope';
import { NewVariableModal } from './components/NewVariableModal';
import { WatchlistSidebar } from './components/WatchlistSidebar';
import { exportVariableReportPdf } from './utils/pdfExport';
import { INITIAL_VARIABLES } from './data/presets';
import {
  getVariableLocalizedMeta,
  Language,
  LANGUAGE_LABELS,
  LANGUAGE_LOCALE,
  PATTERN_LABELS_BY_LANG,
  TRANSLATIONS,
} from './i18n/translations';
import { BinaryVariable, BitWidth, Endianness, StreamPattern } from './types/binary';
import {
  appendHistorySample,
  decodeAllInterpretations,
  formatBitsMetric,
  formatBytesMetric,
  MAX_BUFFER_BYTES,
  resizeBytes,
  stepVariableStream,
} from './utils/binaryCodec';

type PageResolution = 'padrao' | 'compacta' | 'foco';

function getInitialLanguage(): Language {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem('bitscope_lang');
    if (saved === 'pt' || saved === 'en' || saved === 'es') return saved;
  }
  return 'pt';
}

function formatStopwatch(ms: number): string {
  const totalTenths = Math.floor(ms / 100);
  const tenths = totalTenths % 10;
  const totalSeconds = Math.floor(totalTenths / 10);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

export default function App() {
  const [lang, setLang] = useState<Language>(getInitialLanguage);
  const [variables, setVariables] = useState<BinaryVariable[]>(INITIAL_VARIABLES);
  const [activeId, setActiveId] = useState<string>(INITIAL_VARIABLES[0].id);
  const [globalRunning, setGlobalRunning] = useState<boolean>(true);
  const [streamLocked, setStreamLocked] = useState<boolean>(false);
  const [refreshHz, setRefreshHz] = useState<number>(4);
  const [isDark, setIsDark] = useState<boolean>(true);
  const [pageResolution, setPageResolution] = useState<PageResolution>('padrao');
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [chatOpen, setChatOpen] = useState<boolean>(false);
  const [pendingChatPrompt, setPendingChatPrompt] = useState<{
    id: number;
    prompt: string;
  } | null>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);

  // Top-bar Stopwatch state
  const [stopwatchMs, setStopwatchMs] = useState<number>(0);
  const [stopwatchRunning, setStopwatchRunning] = useState<boolean>(true);
  const stopwatchLastTsRef = useRef<number | null>(null);

  const tickRef = useRef<number>(0);
  const t = TRANSLATIONS[lang];
  const locale = LANGUAGE_LOCALE[lang];
  const patternLabels = PATTERN_LABELS_BY_LANG[lang];
  const isCompact = pageResolution === 'compacta';
  const isFocus = pageResolution === 'foco';

  // Sync language preference and document metadata
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t.pageTitle;
    try {
      window.localStorage.setItem('bitscope_lang', lang);
    } catch {
      // Ignore storage failures
    }
  }, [lang, locale, t.pageTitle]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // Top-bar stopwatch ticker (high-precision delta via performance.now)
  useEffect(() => {
    if (!stopwatchRunning) {
      stopwatchLastTsRef.current = null;
      return;
    }
    stopwatchLastTsRef.current = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const last = stopwatchLastTsRef.current ?? now;
      stopwatchLastTsRef.current = now;
      setStopwatchMs((prev) => prev + (now - last));
    }, 100);
    return () => window.clearInterval(timer);
  }, [stopwatchRunning]);

  // Real-time stream engine updating all streaming variables at configured Hz (halts when streamLocked)
  useEffect(() => {
    if (!globalRunning || streamLocked) return;
    const intervalMs = Math.max(50, Math.round(1000 / refreshHz));
    const timer = window.setInterval(() => {
      tickRef.current += 1;
      const tick = tickRef.current;
      setVariables((prev) =>
        prev.map((v) => (v.streaming ? stepVariableStream(v, tick) : v))
      );
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [globalRunning, streamLocked, refreshHz]);

  const activeVariable = useMemo(
    () => variables.find((v) => v.id === activeId) ?? variables[0],
    [variables, activeId]
  );

  const decoded = useMemo(
    () =>
      decodeAllInterpretations(
        activeVariable.bytes,
        activeVariable.bitWidth,
        activeVariable.endianness
      ),
    [activeVariable.bytes, activeVariable.bitWidth, activeVariable.endianness]
  );

  const updateActiveVariable = useCallback(
    (updater: (prev: BinaryVariable) => BinaryVariable) => {
      setVariables((prev) =>
        prev.map((v) => (v.id === activeVariable.id ? updater(v) : v))
      );
    },
    [activeVariable.id]
  );

  const handleUpdateBytes = useCallback(
    (nextBytes: Uint8Array) => {
      updateActiveVariable((prev) =>
        appendHistorySample({
          ...prev,
          bytes: nextBytes,
        })
      );
    },
    [updateActiveVariable]
  );

  const handleChangeBitWidth = (nextWidth: BitWidth) => {
    updateActiveVariable((prev) => {
      const resized = resizeBytes(prev.bytes, nextWidth, prev.endianness);
      return appendHistorySample({
        ...prev,
        bitWidth: nextWidth,
        bytes: resized,
      });
    });
  };

  const handleChangeEndianness = (nextEndian: Endianness) => {
    updateActiveVariable((prev) => ({
      ...prev,
      endianness: nextEndian,
      updatedAt: Date.now(),
    }));
  };

  const handleChangePattern = (nextPattern: StreamPattern) => {
    updateActiveVariable((prev) => ({
      ...prev,
      pattern: nextPattern,
      streaming: nextPattern !== 'manual',
      updatedAt: Date.now(),
    }));
  };

  const activeMeta = useMemo(
    () =>
      getVariableLocalizedMeta(
        activeVariable.id,
        activeVariable.name,
        activeVariable.category,
        lang
      ),
    [activeVariable.id, activeVariable.name, activeVariable.category, lang]
  );

  const handleLockStream = useCallback(() => {
    setStreamLocked(true);
    setGlobalRunning(false);
  }, []);

  const handleUnlockStream = useCallback(() => {
    setStreamLocked(false);
    setGlobalRunning(true);
  }, []);

  const handleResetStopwatch = () => {
    stopwatchLastTsRef.current = performance.now();
    setStopwatchMs(0);
  };

  const handleToggleVariableStream = (id: string) => {
    if (streamLocked) return;
    setVariables((prev) =>
      prev.map((v) =>
        v.id === id
          ? {
              ...v,
              streaming: !v.streaming,
              pattern: !v.streaming && v.pattern === 'manual' ? 'counter' : v.pattern,
            }
          : v
      )
    );
  };

  const handleDeleteVariable = (id: string) => {
    setVariables((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((v) => v.id !== id);
      if (id === activeId && next.length > 0) {
        setActiveId(next[0].id);
      }
      return next;
    });
  };

  const handleCreateVariable = (newVar: BinaryVariable) => {
    setVariables((prev) => [newVar, ...prev]);
    setActiveId(newVar.id);
  };

  const handleImportFile = (fileName: string, bytes: Uint8Array) => {
    const now = Date.now();
    const last = bytes[bytes.length - 1] ?? 0;
    const imported: BinaryVariable = {
      id: `file-${now}`,
      name: fileName,
      category: t.fileCategory,
      bitWidth: 'bytes',
      bytes,
      endianness: 'big',
      pattern: 'manual',
      streaming: false,
      updatedAt: now,
      history: [{ ts: now, numeric: last, byte0: last }],
    };
    setVariables((prev) => [imported, ...prev]);
    setActiveId(imported.id);
  };

  const handleDropFile = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    try {
      const buf = await file.slice(0, MAX_BUFFER_BYTES).arrayBuffer();
      const bytes = new Uint8Array(buf);
      handleImportFile(file.name, bytes.length > 0 ? bytes : new Uint8Array([0]));
    } catch {
      // Ignore unreadable drop
    }
  };

  const handleClearHistory = () => {
    updateActiveVariable((prev) => {
      const last = prev.history[prev.history.length - 1];
      return {
        ...prev,
        history: last ? [last] : [],
      };
    });
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleExplainActiveVariable = useCallback(() => {
    setPendingChatPrompt({
      id: Date.now(),
      prompt: t.explainPromptForVar(activeMeta.name, decoded.hexPrefixed, decoded.bitCount),
    });
    setChatOpen(true);
  }, [activeMeta.name, decoded.hexPrefixed, decoded.bitCount, t]);

  const anyStreaming = globalRunning && !streamLocked && variables.some((v) => v.streaming);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDropFile}
      className="min-h-dvh lg:h-dvh lg:overflow-hidden flex flex-col bg-white dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
    >
      {/* Top Bar: 3-zone contract */}
      <header
        className={`${
          isCompact ? 'h-11 px-4' : 'h-13 px-5'
        } border-b border-slate-200 dark:border-slate-800/90 flex items-center justify-between gap-4 bg-white dark:bg-[#0B0F17] shrink-0`}
      >
        <a
          href="#topo"
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          BitScope
        </a>

        <nav
          aria-label={t.navAriaLabel}
          className="hidden lg:flex items-center gap-6 text-xs font-medium text-slate-600 dark:text-slate-400"
        >
          <button
            type="button"
            onClick={() => scrollToSection('entradas-sincronizadas')}
            className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {t.navInputs}
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('matriz-bits')}
            className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {t.navMatrix}
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('calculadora-logica')}
            className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {t.navBitwise}
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('decodificador')}
            className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {t.navInterpretations}
          </button>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Top-Bar Stopwatch */}
          <div
            role="timer"
            aria-label={t.stopwatchAria}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#141B29] px-2 py-1"
          >
            <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <span className="font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100 min-w-[54px] text-center">
              {formatStopwatch(stopwatchMs)}
            </span>
            <button
              type="button"
              onClick={() => setStopwatchRunning((r) => !r)}
              title={stopwatchRunning ? t.stopwatchPauseTitle : t.stopwatchStartTitle}
              aria-label={stopwatchRunning ? t.stopwatchPauseTitle : t.stopwatchStartTitle}
              className="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {stopwatchRunning ? (
                <Pause className="w-3 h-3 text-amber-500" aria-hidden="true" />
              ) : (
                <Play className="w-3 h-3 text-emerald-500" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={handleResetStopwatch}
              title={t.stopwatchResetTitle}
              aria-label={t.stopwatchResetTitle}
              className="p-0.5 rounded text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 hover:text-slate-900 dark:hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>

          {/* Language Switcher (PT | EN | ES) */}
          <div
            role="group"
            aria-label={t.languageAriaLabel}
            className="inline-flex rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#141B29] p-0.5"
          >
            {(['pt', 'en', 'es'] as Language[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                title={LANGUAGE_LABELS[code].name}
                aria-pressed={lang === code}
                className={`px-2 py-1 text-[11px] font-mono font-semibold rounded transition-colors whitespace-nowrap ${
                  lang === code
                    ? 'bg-white dark:bg-[#1E293B] text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {LANGUAGE_LABELS[code].short}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.newVariableBtn}</span>
          </button>
        </div>
      </header>

      {/* Workspace Control Toolbar */}
      <div
        className={`${
          isCompact ? 'px-4 py-1.5' : 'px-5 py-2.5'
        } border-b border-slate-200 dark:border-slate-800/90 bg-slate-50/80 dark:bg-[#0F1521] flex flex-wrap items-center justify-between gap-3 shrink-0`}
      >
        <div className="min-w-0">
          <h1 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
            {activeMeta.name}
          </h1>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>{activeMeta.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {activeVariable.bitWidth === 'bytes'
                ? `${activeVariable.bytes.length.toLocaleString(locale)} ${t.bytesLabel} · ${formatBytesMetric(activeVariable.bytes.length)} (${formatBitsMetric(activeVariable.bytes.length * 8)})`
                : `${activeVariable.bitWidth} ${t.bitsLabel}`}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {activeVariable.endianness === 'big' ? 'Big-Endian' : 'Little-Endian'}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                streamLocked
                  ? 'text-amber-600 dark:text-amber-400 font-medium'
                  : anyStreaming && activeVariable.streaming
                    ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                    : 'text-slate-500 dark:text-slate-400'
              }
            >
              {streamLocked
                ? t.streamLockedBadge
                : anyStreaming && activeVariable.streaming
                  ? t.streamActive(refreshHz)
                  : globalRunning
                    ? t.directEdit
                    : t.streamPaused}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Bit-width Segmented Control */}
          <div
            role="group"
            aria-label={t.bitWidthAria}
            className="inline-flex rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#141B29] p-0.5"
          >
            {([8, 16, 32, 64, 'bytes'] as BitWidth[]).map((w) => {
              const selected = activeVariable.bitWidth === w;
              return (
                <button
                  key={String(w)}
                  type="button"
                  onClick={() => handleChangeBitWidth(w)}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    selected
                      ? 'bg-white dark:bg-[#1E293B] text-blue-600 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {w === 'bytes' ? t.bytesOption : `${w}b`}
                </button>
              );
            })}
          </div>

          {/* Endianness Segmented Control */}
          <div
            role="group"
            aria-label={t.endiannessAria}
            className="inline-flex rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#141B29] p-0.5"
          >
            <button
              type="button"
              onClick={() => handleChangeEndianness('big')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                activeVariable.endianness === 'big'
                  ? 'bg-white dark:bg-[#1E293B] text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Big-Endian
            </button>
            <button
              type="button"
              onClick={() => handleChangeEndianness('little')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                activeVariable.endianness === 'little'
                  ? 'bg-white dark:bg-[#1E293B] text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Little-Endian
            </button>
          </div>

          {/* Stream Pattern Selector for Active Variable */}
          <select
            value={activeVariable.pattern}
            disabled={streamLocked}
            onChange={(e) => handleChangePattern(e.target.value as StreamPattern)}
            aria-label={t.patternAria}
            className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B29] text-slate-700 dark:text-slate-200 disabled:opacity-55 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {Object.entries(patternLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          {/* Refresh Rate + Global Play/Pause */}
          <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B29]">
            <button
              type="button"
              disabled={streamLocked}
              title={streamLocked ? t.streamLockedTitle : undefined}
              onClick={() => setGlobalRunning((r) => !r)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-55 rounded-l-md transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {globalRunning && !streamLocked ? (
                <>
                  <Pause className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                  <span>{t.pauseRealtime}</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                  <span>{t.resumeRealtime}</span>
                </>
              )}
            </button>
            <select
              value={refreshHz}
              onChange={(e) => setRefreshHz(Number(e.target.value))}
              aria-label={t.sampleRateAria}
              className="px-2 py-1.5 text-xs font-mono tabular-nums border-l border-slate-200 dark:border-slate-800 bg-transparent text-slate-600 dark:text-slate-300 rounded-r-md focus:outline-none"
            >
              <option value={1}>1 Hz</option>
              <option value={4}>4 Hz</option>
              <option value={10}>10 Hz</option>
              <option value={20}>20 Hz</option>
            </select>
          </div>

          {/* Stream Lock / Unlock Button */}
          <button
            type="button"
            onClick={streamLocked ? handleUnlockStream : handleLockStream}
            title={streamLocked ? t.streamLockedTitle : t.lockStreamBtn}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              streamLocked
                ? 'border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B29] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {streamLocked ? (
              <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{streamLocked ? t.unlockStreamBtn : t.lockStreamBtn}</span>
          </button>

          {/* Page Resolution / Layout Density Switcher */}
          <div
            role="group"
            aria-label={t.layoutAria}
            className="inline-flex rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#141B29] p-0.5"
          >
            {(
              [
                { id: 'padrao', label: t.layoutStandard },
                { id: 'compacta', label: t.layoutCompact },
                { id: 'foco', label: t.layoutFocus },
              ] as { id: PageResolution; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPageResolution(opt.id)}
                className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  pageResolution === opt.id
                    ? 'bg-white dark:bg-[#1E293B] text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Export Natural-Language PDF (also locks stream after sorting first 10 numbers) */}
          <button
            type="button"
            onClick={() => {
              exportVariableReportPdf(activeVariable, decoded, lang);
              handleLockStream();
            }}
            title={t.exportPdfTitle}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B29] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <FileDown className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>{t.exportPdfBtn}</span>
          </button>

          {/* Chatbot Toggle */}
          <button
            type="button"
            onClick={() => setChatOpen((o) => !o)}
            aria-expanded={chatOpen}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              chatOpen
                ? 'border-blue-500 bg-blue-600 text-white'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B29] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.chatbotBtn}</span>
          </button>

          {/* Theme Switch */}
          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            aria-label={isDark ? t.themeToLight : t.themeToDark}
            title={isDark ? t.themeToLight : t.themeToDark}
            className="p-2 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B29] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Single-Screen 3-Column Workbench */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row lg:overflow-hidden">
        {/* Left: Variable Watchlist & Live Channels */}
        {!isFocus && (
          <WatchlistSidebar
            variables={variables}
            activeId={activeVariable.id}
            onSelect={setActiveId}
            onToggleStream={handleToggleVariableStream}
            onDelete={handleDeleteVariable}
            onImportFile={handleImportFile}
            compact={isCompact}
            lang={lang}
            streamLocked={streamLocked}
          />
        )}

        {/* Center: Synchronized Inputs + Bit Matrix + Live Oscilloscope */}
        <div
          id="entradas-sincronizadas"
          className="flex-1 min-w-0 min-h-0 flex flex-col lg:overflow-y-auto bg-white dark:bg-[#0B0F17]"
        >
          <LiveInputsBar
            variable={activeVariable}
            decoded={decoded}
            onUpdateBytes={handleUpdateBytes}
            compact={isCompact}
            lang={lang}
          />

          <div className="flex-1">
            <BitMatrix
              variable={activeVariable}
              onUpdateBytes={handleUpdateBytes}
              compact={isCompact}
              lang={lang}
            />
          </div>

          <LiveOscilloscope
            history={activeVariable.history}
            variableName={activeMeta.name}
            onClearHistory={handleClearHistory}
            lang={lang}
            streamLocked={streamLocked}
          />
        </div>

        {/* Right: All Decoded Data & Statistics in Real Time */}
        {!isFocus && (
          <InterpretationsPanel
            variable={activeVariable}
            decoded={decoded}
            compact={isCompact}
            onExplainInChat={handleExplainActiveVariable}
            onAfterPdfExport={handleLockStream}
            lang={lang}
          />
        )}
      </main>

      {/* Drag & Drop File Overlay */}
      {dragActive && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-blue-950/75 border-4 border-dashed border-blue-400 pointer-events-none">
          <div className="px-6 py-4 rounded-lg bg-slate-900 text-white text-sm font-medium shadow-lg">
            {t.dropOverlay}
          </div>
        </div>
      )}

      <NewVariableModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreate={handleCreateVariable}
        lang={lang}
      />

      <ChatbotDrawer
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        variable={activeVariable}
        decoded={decoded}
        pendingPrompt={pendingChatPrompt}
        onConsumePendingPrompt={() => setPendingChatPrompt(null)}
        lang={lang}
        streamLocked={streamLocked}
        onLockStream={handleLockStream}
        onUnlockStream={handleUnlockStream}
      />
    </div>
  );
}
