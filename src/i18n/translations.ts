import { BitWidth, StreamPattern } from '../types/binary';

export type Language = 'pt' | 'en' | 'es';

export const LANGUAGE_LOCALE: Record<Language, string> = {
  pt: 'pt-BR',
  en: 'en-US',
  es: 'es-ES',
};

export const LANGUAGE_LABELS: Record<Language, { short: string; name: string }> = {
  pt: { short: 'PT', name: 'Português' },
  en: { short: 'EN', name: 'English' },
  es: { short: 'ES', name: 'Español' },
};

export interface PresetTranslation {
  name: string;
  category: string;
  bitFields?: string[];
}

export const PRESET_TRANSLATIONS: Record<Language, Record<string, PresetTranslation>> = {
  pt: {
    'var-adc-temp': {
      name: 'Sensor ADC Temperatura',
      category: 'Telemetria',
      bitFields: ['Canal Mux', 'Amostra 12-bit'],
    },
    'var-plc-status': {
      name: 'Registrador Status PLC',
      category: 'Controlador',
      bitFields: ['Falha', 'Alerta', 'Modo Op', 'Bomba', 'Válvula', 'Aquecedor', 'Pronto'],
    },
    'var-ieee-float': {
      name: 'Ponto Flutuante IEEE 754',
      category: 'Numérico',
      bitFields: ['Sinal', 'Expoente (8b)', 'Mantissa (23b)'],
    },
    'var-lfsr-8': {
      name: 'Gerador LFSR 8-bit',
      category: 'Criptografia',
    },
    'var-can-frame': {
      name: 'Quadro Barramento CAN',
      category: 'Protocolo',
    },
    'var-rgba-color': {
      name: 'Pixel Cor RGBA',
      category: 'Gráfico',
      bitFields: ['Vermelho (R)', 'Verde (G)', 'Azul (B)', 'Alfa (A)'],
    },
    'var-bcd-clock': {
      name: 'Relógio Tempo Real BCD',
      category: 'Sistema',
    },
    'var-utf8-buffer': {
      name: 'Buffer Texto UTF-8',
      category: 'Memória',
    },
    'var-texto-pt-utf8': {
      name: 'Texto Português UTF-8 / ASCII',
      category: 'Texto PT',
    },
  },
  en: {
    'var-adc-temp': {
      name: 'ADC Temperature Sensor',
      category: 'Telemetry',
      bitFields: ['Mux Channel', '12-bit Sample'],
    },
    'var-plc-status': {
      name: 'PLC Status Register',
      category: 'Controller',
      bitFields: ['Fault', 'Warning', 'Op Mode', 'Pump', 'Valve', 'Heater', 'Ready'],
    },
    'var-ieee-float': {
      name: 'IEEE 754 Floating Point',
      category: 'Numeric',
      bitFields: ['Sign', 'Exponent (8b)', 'Mantissa (23b)'],
    },
    'var-lfsr-8': {
      name: '8-bit LFSR Generator',
      category: 'Cryptography',
    },
    'var-can-frame': {
      name: 'CAN Bus Frame',
      category: 'Protocol',
    },
    'var-rgba-color': {
      name: 'RGBA Color Pixel',
      category: 'Graphics',
      bitFields: ['Red (R)', 'Green (G)', 'Blue (B)', 'Alpha (A)'],
    },
    'var-bcd-clock': {
      name: 'BCD Real-Time Clock',
      category: 'System',
    },
    'var-utf8-buffer': {
      name: 'UTF-8 Text Buffer',
      category: 'Memory',
    },
    'var-texto-pt-utf8': {
      name: 'Portuguese UTF-8 / ASCII Text',
      category: 'PT Text',
    },
  },
  es: {
    'var-adc-temp': {
      name: 'Sensor ADC Temperatura',
      category: 'Telemetría',
      bitFields: ['Canal Mux', 'Muestra 12-bit'],
    },
    'var-plc-status': {
      name: 'Registro Estado PLC',
      category: 'Controlador',
      bitFields: ['Falla', 'Alerta', 'Modo Op', 'Bomba', 'Válvula', 'Calentador', 'Listo'],
    },
    'var-ieee-float': {
      name: 'Punto Flotante IEEE 754',
      category: 'Numérico',
      bitFields: ['Signo', 'Exponente (8b)', 'Mantisa (23b)'],
    },
    'var-lfsr-8': {
      name: 'Generador LFSR 8-bit',
      category: 'Criptografía',
    },
    'var-can-frame': {
      name: 'Trama Bus CAN',
      category: 'Protocolo',
    },
    'var-rgba-color': {
      name: 'Píxel Color RGBA',
      category: 'Gráficos',
      bitFields: ['Rojo (R)', 'Verde (G)', 'Azul (B)', 'Alfa (A)'],
    },
    'var-bcd-clock': {
      name: 'Reloj Tiempo Real BCD',
      category: 'Sistema',
    },
    'var-utf8-buffer': {
      name: 'Búfer Texto UTF-8',
      category: 'Memoria',
    },
    'var-texto-pt-utf8': {
      name: 'Texto Portugués UTF-8 / ASCII',
      category: 'Texto PT',
    },
  },
};

export function getVariableLocalizedMeta(
  id: string,
  fallbackName: string,
  fallbackCategory: string,
  lang: Language
): { name: string; category: string } {
  const preset = PRESET_TRANSLATIONS[lang][id];
  if (preset) {
    return { name: preset.name, category: preset.category };
  }
  if (fallbackCategory === 'Arquivo' || fallbackCategory === 'File' || fallbackCategory === 'Archivo') {
    const fileCat = lang === 'en' ? 'File' : lang === 'es' ? 'Archivo' : 'Arquivo';
    return { name: fallbackName, category: fileCat };
  }
  if (
    fallbackCategory === 'Personalizada' ||
    fallbackCategory === 'Custom'
  ) {
    const customCat = lang === 'en' ? 'Custom' : 'Personalizada';
    return { name: fallbackName, category: customCat };
  }
  return { name: fallbackName, category: fallbackCategory };
}

export function getBitFieldLocalizedLabel(
  variableId: string,
  index: number,
  fallbackLabel: string,
  lang: Language
): string {
  const translated = PRESET_TRANSLATIONS[lang][variableId]?.bitFields?.[index];
  return translated ?? fallbackLabel;
}

export const PATTERN_LABELS_BY_LANG: Record<Language, Record<StreamPattern, string>> = {
  pt: {
    manual: 'Estático (Manual)',
    counter: 'Contador +1',
    'sine-adc': 'Senoidal ADC',
    'lfsr-noise': 'Pseudo-aleatório LFSR',
    'bit-walk': 'Rotação de Bit',
    'clock-bcd': 'Relógio BCD ao Vivo',
    'pwm-wave': 'Modulação PWM',
  },
  en: {
    manual: 'Static (Manual)',
    counter: 'Counter +1',
    'sine-adc': 'ADC Sine Wave',
    'lfsr-noise': 'LFSR Pseudo-Random',
    'bit-walk': 'Bit Rotation',
    'clock-bcd': 'Live BCD Clock',
    'pwm-wave': 'PWM Modulation',
  },
  es: {
    manual: 'Estático (Manual)',
    counter: 'Contador +1',
    'sine-adc': 'Senoidal ADC',
    'lfsr-noise': 'Pseudoaleatorio LFSR',
    'bit-walk': 'Rotación de Bit',
    'clock-bcd': 'Reloj BCD en Vivo',
    'pwm-wave': 'Modulación PWM',
  },
};

export interface Translations {
  pageTitle: string;
  navAriaLabel: string;
  navInputs: string;
  navMatrix: string;
  navBitwise: string;
  navInterpretations: string;
  newVariableBtn: string;
  languageAriaLabel: string;
  bitsLabel: string;
  bytesLabel: string;
  streamActive: (hz: number) => string;
  directEdit: string;
  streamPaused: string;
  bitWidthAria: string;
  endiannessAria: string;
  bytesOption: string;
  patternAria: string;
  pauseRealtime: string;
  resumeRealtime: string;
  sampleRateAria: string;
  layoutAria: string;
  layoutStandard: string;
  layoutCompact: string;
  layoutFocus: string;
  exportPdfBtn: string;
  exportPdfTitle: string;
  chatbotBtn: string;
  themeToLight: string;
  themeToDark: string;
  dropOverlay: string;
  fileCategory: string;
  // WatchlistSidebar
  watchlistTitle: string;
  filterPlaceholder: string;
  filterAria: string;
  emptyFilter: (q: string) => string;
  liveBadge: string;
  manualBadge: string;
  pauseStreamTitle: (patternLabel: string) => string;
  resumeStreamTitle: (patternLabel: string) => string;
  pauseStreamAria: (name: string) => string;
  resumeStreamAria: (name: string) => string;
  deleteVarTitle: string;
  deleteVarAria: (name: string) => string;
  importBinaryAria: string;
  importBinaryBtn: string;
  fileReadError: string;
  // LiveInputsBar
  inputsSectionAria: string;
  binaryLabel: string;
  hexLabel: string;
  decimalLabel: string;
  floatLabel: (width: BitWidth) => string;
  utf8Label: string;
  invalidBin: string;
  invalidHex: string;
  invalidDec: string;
  invalidFloat: string;
  largeBufferNote: string;
  // BitMatrix
  sectorTitle: (bytesFmt: string, byteCountFmt: string, bitsFmt: string) => string;
  interactiveMatrixTitle: (totalBits: number) => string;
  bitWeight: string;
  bitMask: string;
  bitField: string;
  selectByteHint: string;
  clickDragHint: string;
  orderBigEndian: string;
  orderLittleEndian: string;
  byteLabel: (memOffset: number, msb: number, lsb: number) => string;
  removeByteBtn: string;
  sectorLabel: (current: number, total: number) => string;
  jumpOffsetAria: string;
  goBtn: string;
  startBtn: string;
  prevBtn: string;
  nextBtn: string;
  endBtn: string;
  mappedBitfieldsTitle: string;
  invertBtn: string;
  swapBytesBtn: string;
  fillZeroBtn: string;
  fillOnesBtn: string;
  randomBtn: string;
  bitwiseLabLabel: string;
  operandFormatAria: string;
  operandValueAria: string;
  operandPlaceholder: string;
  resultLabel: string;
  applyToABtn: string;
  invalidOperand: string;
  // LiveOscilloscope
  oscAria: (name: string) => string;
  oscTitle: string;
  minLabel: string;
  maxLabel: string;
  nowLabel: string;
  clearTraceBtn: string;
  numericTrend: (count: number) => string;
  logicAnalyzerTitle: string;
  // InterpretationsPanel
  interpTitle: string;
  nlTranslationTitle: string;
  explainBtn: string;
  pdfReportBtn: string;
  pdfGuideBtn: string;
  bitsOne: string;
  bitsZero: string;
  densityLabel: string;
  parityLabel: string;
  parityEven: string;
  parityOdd: string;
  unsignedIntLabel: (bits: number) => string;
  signedIntLabel: (bits: number) => string;
  uint8LsbLabel: string;
  float32Title: string;
  float64Title: string;
  copyLabel: string;
  copiedLabel: string;
  copyItemTitle: (label: string) => string;
  expLabel: string;
  mantLabel: string;
  binaryFullLabel: string;
  hexMemLabel: string;
  octalLabel: string;
  base64Label: string;
  utf8TextLabel: string;
  utf8StatsSummary: (bytes: number, chars: number) => string;
  emptyLabel: string;
  endianCompareTitle: string;
  bigEndianNetwork: string;
  littleEndianArch: string;
  ipv4Label: string;
  rgbaLabel: string;
  byteTableTitle: (shown: number, total: number) => string;
  // NewVariableModal
  modalTitle: string;
  closeModalAria: string;
  varNameLabel: string;
  varNamePlaceholder: string;
  categoryLabel: string;
  categoryPlaceholder: string;
  defaultCategory: string;
  defaultVarPrefix: string;
  bitWidthLabel: string;
  opt8b: string;
  opt16b: string;
  opt32b: string;
  opt64b: string;
  optBytes: string;
  endianModalLabel: string;
  optBigEndian: string;
  optLittleEndian: string;
  initialValueLabel: string;
  behaviorLabel: string;
  cancelBtn: string;
  createVarBtn: string;
  // ChatbotDrawer
  chatAria: string;
  chatTitle: string;
  newChatTitle: string;
  closePanelTitle: string;
  chatTabExplain: string;
  chatTabSearch: string;
  webSearchToggleTitle: string;
  webOn: string;
  webOff: string;
  statusOffline: string;
  statusReconnect: string;
  statusConnected: string;
  styleLabel: string;
  styleDidactic: string;
  styleStepByStep: string;
  styleTechnical: string;
  readyToExplain: string;
  explainNowBtn: (name: string) => string;
  chooseFocusLabel: string;
  chatEmptyHint: string;
  youLabel: string;
  tutorLabel: string;
  preparingExplanation: string;
  consultedSources: string;
  retryBtn: string;
  chipExplainCurrent: string;
  chipPracticalExample: string;
  chipStepByStep: string;
  chipPracticalPrompt: string;
  chatInputPlaceholder: string;
  chatInputAria: string;
  sendAria: string;
  codeBlockFallbackLang: string;
  searchInputPlaceholder: string;
  searchInputAria: string;
  searchingBtn: string;
  searchBtn: string;
  searchActiveVarBtn: (name: string, hex: string) => string;
  searchingStatus: string;
  explainInChatBtn: string;
  searchQueriesLabel: string;
  searchResultsLabel: (count: number) => string;
  searchEmptyHint: string;
  offlineError: string;
  tempFetchError: string;
  explainPromptForVar: (name: string, hex: string, bits: number) => string;
  stepPromptForVar: (bin: string, hex: string, unsigned: string, signed: string) => string;
  bitfieldsPromptForVar: (name: string) => string;
  floatPromptForVar: (formatted: string) => string;
  endianPromptForVar: (name: string, bigHex: string, littleHex: string) => string;
  ipv4PromptForVar: (name: string, ipv4: string) => string;
  rgbaPromptForVar: (name: string, colorHex: string) => string;
  searchVarPrompt: (name: string, hex: string, bits: number) => string;
  promptLabels: {
    explainVar: string;
    stepByStep: string;
    bitfields: string;
    float32: string;
    endianness: string;
    ipv4: string;
    rgba: string;
  };
  // 10-number sorting & stream lock
  streamLockedBadge: string;
  lockStreamBtn: string;
  unlockStreamBtn: string;
  streamLockedTitle: string;
  sort10AndLockBtn: string;
  sorted10Title: string;
  sorted10SourceHistory: string;
  sorted10SourceBytes: string;
  originalOrderLabel: string;
  ascendingOrderLabel: string;
  streamLockedNotice: string;
  sorted10ChatPrompt: (name: string, original: number[], sorted: number[]) => string;
  // Top-bar stopwatch
  stopwatchAria: string;
  stopwatchStartTitle: string;
  stopwatchPauseTitle: string;
  stopwatchResetTitle: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  pt: {
    pageTitle: 'BitScope — Inspetor Binário em Tempo Real',
    navAriaLabel: 'Navegação do inspetor',
    navInputs: 'Entradas',
    navMatrix: 'Matriz de Bits',
    navBitwise: 'Operações Lógicas',
    navInterpretations: 'Interpretações',
    newVariableBtn: 'Nova Variável',
    languageAriaLabel: 'Idioma da interface',
    bitsLabel: 'bits',
    bytesLabel: 'bytes',
    streamActive: (hz) => `Fluxo ativo (${hz} Hz)`,
    directEdit: 'Edição direta',
    streamPaused: 'Transmissão pausada',
    bitWidthAria: 'Largura da variável em bits',
    endiannessAria: 'Ordem dos bytes',
    bytesOption: 'Bytes',
    patternAria: 'Padrão de atualização da variável',
    pauseRealtime: 'Pausar Tempo Real',
    resumeRealtime: 'Retomar Tempo Real',
    sampleRateAria: 'Frequência de amostragem em Hertz',
    layoutAria: 'Resolução e layout da página',
    layoutStandard: 'Padrão',
    layoutCompact: 'Compacta',
    layoutFocus: 'Foco Matriz',
    exportPdfBtn: 'Exportar PDF',
    exportPdfTitle: 'Exportar tradução da variável para linguagem natural em PDF',
    chatbotBtn: 'Chatbot Explicação',
    themeToLight: 'Alternar para modo claro',
    themeToDark: 'Alternar para modo escuro',
    dropOverlay: 'Solte qualquer arquivo aqui para inspecionar os bytes e bits em tempo real',
    fileCategory: 'Arquivo',
    watchlistTitle: 'Variáveis Monitoradas',
    filterPlaceholder: 'Filtrar por nome ou tipo...',
    filterAria: 'Filtrar variáveis monitoradas',
    emptyFilter: (q) => `Nenhuma variável encontrada para "${q}".`,
    liveBadge: 'Ao vivo',
    manualBadge: 'Manual',
    pauseStreamTitle: (p) => `Pausar (${p})`,
    resumeStreamTitle: (p) => `Retomar (${p})`,
    pauseStreamAria: (name) => `Pausar fluxo de ${name}`,
    resumeStreamAria: (name) => `Iniciar fluxo de ${name}`,
    deleteVarTitle: 'Remover variável',
    deleteVarAria: (name) => `Remover ${name}`,
    importBinaryAria: 'Selecionar arquivo binário',
    importBinaryBtn: 'Importar Arquivo Binário',
    fileReadError: 'Não foi possível ler o arquivo selecionado.',
    inputsSectionAria: 'Entradas sincronizadas em tempo real',
    binaryLabel: 'Binário (0b)',
    hexLabel: 'Hexadecimal (0x)',
    decimalLabel: 'Decimal (Inteiro)',
    floatLabel: (w) => `Float IEEE-754 (${w === 64 ? '64b' : '32b'})`,
    utf8Label: 'Texto UTF-8 / ASCII',
    invalidBin: 'Binário inválido',
    invalidHex: 'Hexadecimal inválido',
    invalidDec: 'Decimal inválido',
    invalidFloat: 'Float inválido',
    largeBufferNote:
      'Buffer estendido (exibindo prévia dos primeiros 256 bytes). Edite bytes ou bits diretamente no setor abaixo.',
    sectorTitle: (bFmt, cFmt, bitsFmt) => `Setor de Dados (${bFmt} · ${cFmt} B · ${bitsFmt})`,
    interactiveMatrixTitle: (totalBits) => `Matriz Interativa de Bits (${totalBits} bits)`,
    bitWeight: 'Peso',
    bitMask: 'Máscara',
    bitField: 'Campo',
    selectByteHint: 'Selecione um byte abaixo para editar seus 8 bits em tempo real',
    clickDragHint: 'Clique ou arraste sobre os bits para alternar 0 e 1',
    orderBigEndian: 'Ordem: MSB → LSB (Big-Endian)',
    orderLittleEndian: 'Ordem: MSB → LSB (Memória Little-Endian)',
    byteLabel: (memOffset, msb, lsb) => `Byte ${memOffset} (b${msb}–b${lsb})`,
    removeByteBtn: 'Remover',
    sectorLabel: (cur, tot) => `Setor ${cur.toLocaleString('pt-BR')}/${tot.toLocaleString('pt-BR')}`,
    jumpOffsetAria: 'Ir para offset hexadecimal ou decimal',
    goBtn: 'Ir',
    startBtn: 'Início',
    prevBtn: 'Anterior',
    nextBtn: 'Próximo',
    endBtn: 'Fim',
    mappedBitfieldsTitle: 'Campos de Bits Mapeados',
    invertBtn: 'Inverter (~NOT)',
    swapBytesBtn: 'Trocar Bytes',
    fillZeroBtn: 'Zerar (0)',
    fillOnesBtn: 'Preencher (1)',
    randomBtn: 'Aleatório',
    bitwiseLabLabel: 'Operação Lógica (A op B):',
    operandFormatAria: 'Formato do operando B',
    operandValueAria: 'Valor do operando B',
    operandPlaceholder: 'Operando B',
    resultLabel: 'Resultado:',
    applyToABtn: 'Aplicar em A',
    invalidOperand: 'Operando inválido',
    oscAria: (name) => `Osciloscópio e analisador lógico de ${name}`,
    oscTitle: 'Histórico Temporal e Canais Lógicos (b7–b0)',
    minLabel: 'Mín',
    maxLabel: 'Máx',
    nowLabel: 'Atual',
    clearTraceBtn: 'Limpar Traço',
    numericTrend: (count) => `Tendência Numérica (${count} amostras)`,
    logicAnalyzerTitle: 'Analisador Lógico (Byte Inferior)',
    interpTitle: 'Interpretações em Tempo Real',
    nlTranslationTitle: 'Tradução em Linguagem Natural',
    explainBtn: 'Explicar',
    pdfReportBtn: 'Relatório PDF',
    pdfGuideBtn: 'Guia PDF',
    bitsOne: 'Bits 1',
    bitsZero: 'Bits 0',
    densityLabel: 'Densidade',
    parityLabel: 'Paridade',
    parityEven: 'Par',
    parityOdd: 'Ímpar',
    unsignedIntLabel: (bits) => `Inteiro Sem Sinal (uint${bits})`,
    signedIntLabel: (bits) => `Complemento de 2 (int${bits})`,
    uint8LsbLabel: 'uint8 / int8 (LSB)',
    float32Title: 'Ponto Flutuante IEEE 754 (Float32)',
    float64Title: 'Ponto Flutuante IEEE 754 (Float64)',
    copyLabel: 'Copiar',
    copiedLabel: 'Copiado',
    copyItemTitle: (label) => `Copiar ${label}`,
    expLabel: 'Exp',
    mantLabel: 'Mant',
    binaryFullLabel: 'Binário Completo (Agrupado 4b)',
    hexMemLabel: 'Hexadecimal (Bytes em Memória)',
    octalLabel: 'Octal',
    base64Label: 'Base64',
    utf8TextLabel: 'Texto UTF-8 / ASCII (Português)',
    utf8StatsSummary: (bytes, chars) => `${bytes} B · ${chars} chars (UTF-8 / ASCII)`,
    emptyLabel: '(vazio)',
    endianCompareTitle: 'Comparação de Ordem de Bytes (Endianness)',
    bigEndianNetwork: 'Big-Endian (Rede)',
    littleEndianArch: 'Little-Endian (x86/ARM)',
    ipv4Label: 'Endereço IPv4',
    rgbaLabel: 'Amostra RGB/RGBA',
    byteTableTitle: (shown, total) => `Tabela Byte a Byte (${shown} de ${total})`,
    modalTitle: 'Criar Nova Variável Binária',
    closeModalAria: 'Fechar janela',
    varNameLabel: 'Nome da Variável',
    varNamePlaceholder: 'Ex: Sensor Pressão, Flag Rede',
    categoryLabel: 'Categoria',
    categoryPlaceholder: 'Telemetria, Protocolo...',
    defaultCategory: 'Personalizada',
    defaultVarPrefix: 'Variável',
    bitWidthLabel: 'Largura em Bits',
    opt8b: '8 bits (1 byte)',
    opt16b: '16 bits (2 bytes)',
    opt32b: '32 bits (4 bytes)',
    opt64b: '64 bits (8 bytes)',
    optBytes: 'Livre (Buffer de Bytes)',
    endianModalLabel: 'Ordem de Bytes (Endianness)',
    optBigEndian: 'Big-Endian (MSB primeiro)',
    optLittleEndian: 'Little-Endian (LSB primeiro)',
    initialValueLabel: 'Valor Inicial',
    behaviorLabel: 'Comportamento em Tempo Real',
    cancelBtn: 'Cancelar',
    createVarBtn: 'Criar Variável',
    chatAria: 'Chatbot de Explicação',
    chatTitle: 'Chatbot de Explicação',
    newChatTitle: 'Nova conversa',
    closePanelTitle: 'Fechar painel',
    chatTabExplain: 'Explicações',
    chatTabSearch: 'Pesquisa Web',
    webSearchToggleTitle: 'Incluir busca em tempo real no Google Search',
    webOn: 'Web Ativa',
    webOff: 'Web Off',
    statusOffline: 'Offline',
    statusReconnect: 'Reconectar',
    statusConnected: 'Conectado',
    styleLabel: 'Estilo:',
    styleDidactic: 'Didático',
    styleStepByStep: 'Passo a Passo',
    styleTechnical: 'Técnico',
    readyToExplain: 'Variável pronta para explicar',
    explainNowBtn: (name) => `Explicar ${name} agora`,
    chooseFocusLabel: 'Ou escolha um foco de explicação:',
    chatEmptyHint:
      'Você também pode perguntar sobre qualquer conceito binário, bit específico (ex: "por que o bit 7 muda o sinal?") ou colar uma expressão bitwise abaixo.',
    youLabel: 'Você',
    tutorLabel: 'Tutor BitScope',
    preparingExplanation: 'Preparando explicação...',
    consultedSources: 'Fontes consultadas',
    retryBtn: 'Tentar novamente',
    chipExplainCurrent: 'Explicar variável atual',
    chipPracticalExample: 'Exemplo prático',
    chipStepByStep: 'Cálculo passo a passo',
    chipPracticalPrompt: 'Me dê um exemplo prático de onde esse formato binário aparece no dia a dia.',
    chatInputPlaceholder: 'Peça uma explicação sobre bits, máscaras, float, texto...',
    chatInputAria: 'Pergunta para o chatbot de explicação',
    sendAria: 'Enviar pergunta',
    codeBlockFallbackLang: 'código / bits',
    searchInputPlaceholder: 'Pesquisar padrão técnico (ex: IEEE 754, CAN bus)...',
    searchInputAria: 'Consulta Google Search',
    searchingBtn: 'Buscando...',
    searchBtn: 'Pesquisar',
    searchActiveVarBtn: (name, hex) => `Pesquisar variável ativa: ${name} (${hex})`,
    searchingStatus: 'Consultando Google Search...',
    explainInChatBtn: 'Explicar no Chat',
    searchQueriesLabel: 'Consultas:',
    searchResultsLabel: (count) => `Resultados e Fontes (${count})`,
    searchEmptyHint:
      'Use a barra acima para pesquisar normas, datasheets ou protocolos técnicos no Google Search com links verificados.',
    offlineError: 'Sem conexão com a internet no navegador.',
    tempFetchError: 'Falha temporária de conexão com o servidor. Clique em Tentar novamente.',
    explainPromptForVar: (name, hex, bits) =>
      `Explique de forma clara o que representa a variável "${name}" (${hex}, ${bits} bits) e como seus bits formam as interpretações exibidas.`,
    stepPromptForVar: (bin, hex, unsigned, signed) =>
      `Mostre passo a passo como converter o padrão binário atual (${bin}) para hexadecimal (${hex}) e decimal (${unsigned} sem sinal / ${signed} em complemento de 2).`,
    bitfieldsPromptForVar: (name) =>
      `Explique cada um dos campos de bits mapeados em "${name}" e o que significam seus estados atuais (0 ou 1).`,
    floatPromptForVar: (formatted) =>
      `Explique como os 32 bits atuais formam o número Float32 ${formatted} pelo padrão IEEE-754 (bit de sinal, expoente com viés 127 e mantissa).`,
    endianPromptForVar: (name, bigHex, littleHex) =>
      `Explique por que os mesmos bytes de "${name}" valem ${bigHex} em Big-Endian e ${littleHex} em Little-Endian, e onde cada ordem é usada.`,
    ipv4PromptForVar: (name, ipv4) =>
      `Explique como os 4 bytes de "${name}" formam o endereço IPv4 ${ipv4}.`,
    rgbaPromptForVar: (name, colorHex) =>
      `Explique como os bytes de "${name}" representam os canais de cor ${colorHex}.`,
    searchVarPrompt: (name, hex, bits) =>
      `Explique e busque referências na web sobre "${name}" (${hex}, ${bits} bits)`,
    promptLabels: {
      explainVar: 'Explicar esta variável em linguagem natural',
      stepByStep: 'Como calcular este valor passo a passo?',
      bitfields: 'Explicar cada campo de bits (registrador)',
      float32: 'Decompor IEEE-754 Float32 (Sinal, Expoente, Mantissa)',
      endianness: 'Comparar Big-Endian vs Little-Endian aqui',
      ipv4: 'Explicar octetos IPv4',
      rgba: 'Explicar canais de cor RGBA',
    },
    streamLockedBadge: 'Fluxo travado',
    lockStreamBtn: 'Travar Fluxo',
    unlockStreamBtn: 'Destravar Fluxo',
    streamLockedTitle: 'Fluxo travado após ordenação/exportação. Clique para destravar.',
    sort10AndLockBtn: 'Ordenar 10 primeiros & Travar fluxo',
    sorted10Title: '10 Primeiros Números Ordenados',
    sorted10SourceHistory: 'Amostras iniciais do fluxo',
    sorted10SourceBytes: 'Primeiros bytes do buffer',
    originalOrderLabel: 'Ordem original',
    ascendingOrderLabel: 'Ordem crescente',
    streamLockedNotice: 'Os 10 primeiros números foram ordenados e o fluxo em tempo real foi travado.',
    sorted10ChatPrompt: (name, original, sorted) =>
      `Analise e explique os 10 primeiros números da variável "${name}" após a ordenação crescente (e o travamento do fluxo):\n- Originais (10 primeiros): [${original.join(', ')}]\n- Ordenados (crescente): [${sorted.join(', ')}]`,
    stopwatchAria: 'Cronômetro de tempo',
    stopwatchStartTitle: 'Iniciar cronômetro',
    stopwatchPauseTitle: 'Pausar cronômetro',
    stopwatchResetTitle: 'Zerar cronômetro',
  },
  en: {
    pageTitle: 'BitScope — Real-Time Binary Inspector',
    navAriaLabel: 'Inspector navigation',
    navInputs: 'Inputs',
    navMatrix: 'Bit Matrix',
    navBitwise: 'Bitwise Ops',
    navInterpretations: 'Interpretations',
    newVariableBtn: 'New Variable',
    languageAriaLabel: 'Interface language',
    bitsLabel: 'bits',
    bytesLabel: 'bytes',
    streamActive: (hz) => `Live stream (${hz} Hz)`,
    directEdit: 'Direct edit',
    streamPaused: 'Stream paused',
    bitWidthAria: 'Variable bit width',
    endiannessAria: 'Byte order',
    bytesOption: 'Bytes',
    patternAria: 'Variable stream pattern',
    pauseRealtime: 'Pause Real-Time',
    resumeRealtime: 'Resume Real-Time',
    sampleRateAria: 'Sampling frequency in Hertz',
    layoutAria: 'Page density and layout',
    layoutStandard: 'Standard',
    layoutCompact: 'Compact',
    layoutFocus: 'Matrix Focus',
    exportPdfBtn: 'Export PDF',
    exportPdfTitle: 'Export variable natural-language translation as PDF',
    chatbotBtn: 'Explanation Chatbot',
    themeToLight: 'Switch to light mode',
    themeToDark: 'Switch to dark mode',
    dropOverlay: 'Drop any file here to inspect its bytes and bits in real time',
    fileCategory: 'File',
    watchlistTitle: 'Monitored Variables',
    filterPlaceholder: 'Filter by name or type...',
    filterAria: 'Filter monitored variables',
    emptyFilter: (q) => `No variables found for "${q}".`,
    liveBadge: 'Live',
    manualBadge: 'Manual',
    pauseStreamTitle: (p) => `Pause (${p})`,
    resumeStreamTitle: (p) => `Resume (${p})`,
    pauseStreamAria: (name) => `Pause stream for ${name}`,
    resumeStreamAria: (name) => `Start stream for ${name}`,
    deleteVarTitle: 'Remove variable',
    deleteVarAria: (name) => `Remove ${name}`,
    importBinaryAria: 'Select binary file',
    importBinaryBtn: 'Import Binary File',
    fileReadError: 'Could not read the selected file.',
    inputsSectionAria: 'Real-time synchronized inputs',
    binaryLabel: 'Binary (0b)',
    hexLabel: 'Hexadecimal (0x)',
    decimalLabel: 'Decimal (Integer)',
    floatLabel: (w) => `IEEE-754 Float (${w === 64 ? '64b' : '32b'})`,
    utf8Label: 'UTF-8 / ASCII Text',
    invalidBin: 'Invalid binary value',
    invalidHex: 'Invalid hexadecimal value',
    invalidDec: 'Invalid decimal value',
    invalidFloat: 'Invalid float value',
    largeBufferNote:
      'Extended buffer (showing preview of the first 256 bytes). Edit bytes or bits directly in the sector below.',
    sectorTitle: (bFmt, cFmt, bitsFmt) => `Data Sector (${bFmt} · ${cFmt} B · ${bitsFmt})`,
    interactiveMatrixTitle: (totalBits) => `Interactive Bit Matrix (${totalBits} bits)`,
    bitWeight: 'Weight',
    bitMask: 'Mask',
    bitField: 'Field',
    selectByteHint: 'Select a byte below to edit its 8 bits in real time',
    clickDragHint: 'Click or drag across bits to toggle 0 and 1',
    orderBigEndian: 'Order: MSB → LSB (Big-Endian)',
    orderLittleEndian: 'Order: MSB → LSB (Little-Endian Memory)',
    byteLabel: (memOffset, msb, lsb) => `Byte ${memOffset} (b${msb}–b${lsb})`,
    removeByteBtn: 'Remove',
    sectorLabel: (cur, tot) => `Sector ${cur.toLocaleString('en-US')}/${tot.toLocaleString('en-US')}`,
    jumpOffsetAria: 'Jump to hexadecimal or decimal offset',
    goBtn: 'Go',
    startBtn: 'Start',
    prevBtn: 'Prev',
    nextBtn: 'Next',
    endBtn: 'End',
    mappedBitfieldsTitle: 'Mapped Bit Fields',
    invertBtn: 'Invert (~NOT)',
    swapBytesBtn: 'Swap Bytes',
    fillZeroBtn: 'Zero (0)',
    fillOnesBtn: 'Fill (1)',
    randomBtn: 'Random',
    bitwiseLabLabel: 'Bitwise Operation (A op B):',
    operandFormatAria: 'Operand B format',
    operandValueAria: 'Operand B value',
    operandPlaceholder: 'Operand B',
    resultLabel: 'Result:',
    applyToABtn: 'Apply to A',
    invalidOperand: 'Invalid operand',
    oscAria: (name) => `Oscilloscope and logic analyzer for ${name}`,
    oscTitle: 'Time History & Logic Channels (b7–b0)',
    minLabel: 'Min',
    maxLabel: 'Max',
    nowLabel: 'Now',
    clearTraceBtn: 'Clear Trace',
    numericTrend: (count) => `Numeric Trend (${count} samples)`,
    logicAnalyzerTitle: 'Logic Analyzer (Lower Byte)',
    interpTitle: 'Real-Time Interpretations',
    nlTranslationTitle: 'Natural Language Translation',
    explainBtn: 'Explain',
    pdfReportBtn: 'PDF Report',
    pdfGuideBtn: 'PDF Guide',
    bitsOne: '1 Bits',
    bitsZero: '0 Bits',
    densityLabel: 'Density',
    parityLabel: 'Parity',
    parityEven: 'Even',
    parityOdd: 'Odd',
    unsignedIntLabel: (bits) => `Unsigned Integer (uint${bits})`,
    signedIntLabel: (bits) => `Two's Complement (int${bits})`,
    uint8LsbLabel: 'uint8 / int8 (LSB)',
    float32Title: 'IEEE 754 Floating Point (Float32)',
    float64Title: 'IEEE 754 Floating Point (Float64)',
    copyLabel: 'Copy',
    copiedLabel: 'Copied',
    copyItemTitle: (label) => `Copy ${label}`,
    expLabel: 'Exp',
    mantLabel: 'Mant',
    binaryFullLabel: 'Full Binary (4b Grouped)',
    hexMemLabel: 'Hexadecimal (Memory Bytes)',
    octalLabel: 'Octal',
    base64Label: 'Base64',
    utf8TextLabel: 'UTF-8 / ASCII Text',
    utf8StatsSummary: (bytes, chars) => `${bytes} B · ${chars} chars (UTF-8 / ASCII)`,
    emptyLabel: '(empty)',
    endianCompareTitle: 'Byte Order Comparison (Endianness)',
    bigEndianNetwork: 'Big-Endian (Network)',
    littleEndianArch: 'Little-Endian (x86/ARM)',
    ipv4Label: 'IPv4 Address',
    rgbaLabel: 'RGB/RGBA Swatch',
    byteTableTitle: (shown, total) => `Byte-by-Byte Table (${shown} of ${total})`,
    modalTitle: 'Create New Binary Variable',
    closeModalAria: 'Close modal',
    varNameLabel: 'Variable Name',
    varNamePlaceholder: 'E.g.: Pressure Sensor, Network Flag',
    categoryLabel: 'Category',
    categoryPlaceholder: 'Telemetry, Protocol...',
    defaultCategory: 'Custom',
    defaultVarPrefix: 'Variable',
    bitWidthLabel: 'Bit Width',
    opt8b: '8 bits (1 byte)',
    opt16b: '16 bits (2 bytes)',
    opt32b: '32 bits (4 bytes)',
    opt64b: '64 bits (8 bytes)',
    optBytes: 'Arbitrary (Byte Buffer)',
    endianModalLabel: 'Byte Order (Endianness)',
    optBigEndian: 'Big-Endian (MSB first)',
    optLittleEndian: 'Little-Endian (LSB first)',
    initialValueLabel: 'Initial Value',
    behaviorLabel: 'Real-Time Behavior',
    cancelBtn: 'Cancel',
    createVarBtn: 'Create Variable',
    chatAria: 'Explanation Chatbot',
    chatTitle: 'Explanation Chatbot',
    newChatTitle: 'New conversation',
    closePanelTitle: 'Close panel',
    chatTabExplain: 'Explanations',
    chatTabSearch: 'Web Search',
    webSearchToggleTitle: 'Include live Google Search grounding',
    webOn: 'Web On',
    webOff: 'Web Off',
    statusOffline: 'Offline',
    statusReconnect: 'Reconnect',
    statusConnected: 'Connected',
    styleLabel: 'Style:',
    styleDidactic: 'Didactic',
    styleStepByStep: 'Step-by-Step',
    styleTechnical: 'Technical',
    readyToExplain: 'Variable ready to explain',
    explainNowBtn: (name) => `Explain ${name} now`,
    chooseFocusLabel: 'Or choose an explanation focus:',
    chatEmptyHint:
      'You can also ask about any binary concept, specific bit (e.g., "why does bit 7 change the sign?"), or paste a bitwise expression below.',
    youLabel: 'You',
    tutorLabel: 'BitScope Tutor',
    preparingExplanation: 'Preparing explanation...',
    consultedSources: 'Consulted sources',
    retryBtn: 'Try again',
    chipExplainCurrent: 'Explain current variable',
    chipPracticalExample: 'Practical example',
    chipStepByStep: 'Step-by-step math',
    chipPracticalPrompt: 'Give me a practical real-world example of where this binary format is used.',
    chatInputPlaceholder: 'Ask for an explanation about bits, masks, float, text...',
    chatInputAria: 'Question for the explanation chatbot',
    sendAria: 'Send question',
    codeBlockFallbackLang: 'code / bits',
    searchInputPlaceholder: 'Search technical standard (e.g., IEEE 754, CAN bus)...',
    searchInputAria: 'Google Search query',
    searchingBtn: 'Searching...',
    searchBtn: 'Search',
    searchActiveVarBtn: (name, hex) => `Search active variable: ${name} (${hex})`,
    searchingStatus: 'Querying Google Search...',
    explainInChatBtn: 'Explain in Chat',
    searchQueriesLabel: 'Queries:',
    searchResultsLabel: (count) => `Results & Sources (${count})`,
    searchEmptyHint:
      'Use the bar above to look up standards, datasheets, or technical protocols on Google Search with verified links.',
    offlineError: 'Browser has no internet connection.',
    tempFetchError: 'Temporary server connection failure. Click Try again.',
    explainPromptForVar: (name, hex, bits) =>
      `Explain clearly in English what the variable "${name}" (${hex}, ${bits} bits) represents and how its bits form the displayed interpretations.`,
    stepPromptForVar: (bin, hex, unsigned, signed) =>
      `Show step by step in English how to convert the current binary pattern (${bin}) to hexadecimal (${hex}) and decimal (${unsigned} unsigned / ${signed} two's complement).`,
    bitfieldsPromptForVar: (name) =>
      `Explain in English each mapped bit field in "${name}" and what its current state (0 or 1) means.`,
    floatPromptForVar: (formatted) =>
      `Explain in English how the current 32 bits form the Float32 value ${formatted} using IEEE-754 (sign bit, biased-127 exponent, and mantissa).`,
    endianPromptForVar: (name, bigHex, littleHex) =>
      `Explain in English why the same bytes of "${name}" evaluate to ${bigHex} in Big-Endian and ${littleHex} in Little-Endian, and where each order is used.`,
    ipv4PromptForVar: (name, ipv4) =>
      `Explain in English how the 4 bytes of "${name}" form the IPv4 address ${ipv4}.`,
    rgbaPromptForVar: (name, colorHex) =>
      `Explain in English how the bytes of "${name}" represent the color channels ${colorHex}.`,
    searchVarPrompt: (name, hex, bits) =>
      `Explain and find web references in English about "${name}" (${hex}, ${bits} bits)`,
    promptLabels: {
      explainVar: 'Explain this variable in natural language',
      stepByStep: 'How to calculate this value step by step?',
      bitfields: 'Explain each bit field (register)',
      float32: 'Break down IEEE-754 Float32 (Sign, Exponent, Mantissa)',
      endianness: 'Compare Big-Endian vs Little-Endian here',
      ipv4: 'Explain IPv4 octets',
      rgba: 'Explain RGBA color channels',
    },
    streamLockedBadge: 'Stream locked',
    lockStreamBtn: 'Lock Stream',
    unlockStreamBtn: 'Unlock Stream',
    streamLockedTitle: 'Stream locked after sorting/export. Click to unlock.',
    sort10AndLockBtn: 'Sort first 10 & Lock stream',
    sorted10Title: 'First 10 Sorted Numbers',
    sorted10SourceHistory: 'Initial stream samples',
    sorted10SourceBytes: 'First buffer bytes',
    originalOrderLabel: 'Original order',
    ascendingOrderLabel: 'Ascending order',
    streamLockedNotice: 'The first 10 numbers have been sorted and the real-time stream is now locked.',
    sorted10ChatPrompt: (name, original, sorted) =>
      `Analyze and explain in English the first 10 numbers of "${name}" after ascending sorting (stream locked):\n- Original (first 10): [${original.join(', ')}]\n- Sorted (ascending): [${sorted.join(', ')}]`,
    stopwatchAria: 'Elapsed stopwatch',
    stopwatchStartTitle: 'Start stopwatch',
    stopwatchPauseTitle: 'Pause stopwatch',
    stopwatchResetTitle: 'Reset stopwatch',
  },
  es: {
    pageTitle: 'BitScope — Inspector Binario en Tiempo Real',
    navAriaLabel: 'Navegación del inspector',
    navInputs: 'Entradas',
    navMatrix: 'Matriz de Bits',
    navBitwise: 'Operaciones Lógicas',
    navInterpretations: 'Interpretaciones',
    newVariableBtn: 'Nueva Variable',
    languageAriaLabel: 'Idioma de la interfaz',
    bitsLabel: 'bits',
    bytesLabel: 'bytes',
    streamActive: (hz) => `Flujo activo (${hz} Hz)`,
    directEdit: 'Edición directa',
    streamPaused: 'Transmisión pausada',
    bitWidthAria: 'Ancho de la variable en bits',
    endiannessAria: 'Orden de los bytes',
    bytesOption: 'Bytes',
    patternAria: 'Patrón de actualización de la variable',
    pauseRealtime: 'Pausar Tiempo Real',
    resumeRealtime: 'Reanudar Tiempo Real',
    sampleRateAria: 'Frecuencia de muestreo en Hercios',
    layoutAria: 'Resolución y diseño de la página',
    layoutStandard: 'Estándar',
    layoutCompact: 'Compacta',
    layoutFocus: 'Foco Matriz',
    exportPdfBtn: 'Exportar PDF',
    exportPdfTitle: 'Exportar traducción de la variable a lenguaje natural en PDF',
    chatbotBtn: 'Chatbot Explicación',
    themeToLight: 'Cambiar a modo claro',
    themeToDark: 'Cambiar a modo oscuro',
    dropOverlay: 'Suelta cualquier archivo aquí para inspeccionar sus bytes y bits en tiempo real',
    fileCategory: 'Archivo',
    watchlistTitle: 'Variables Monitoreadas',
    filterPlaceholder: 'Filtrar por nombre o tipo...',
    filterAria: 'Filtrar variables monitoreadas',
    emptyFilter: (q) => `No se encontraron variables para "${q}".`,
    liveBadge: 'En vivo',
    manualBadge: 'Manual',
    pauseStreamTitle: (p) => `Pausar (${p})`,
    resumeStreamTitle: (p) => `Reanudar (${p})`,
    pauseStreamAria: (name) => `Pausar flujo de ${name}`,
    resumeStreamAria: (name) => `Iniciar flujo de ${name}`,
    deleteVarTitle: 'Eliminar variable',
    deleteVarAria: (name) => `Eliminar ${name}`,
    importBinaryAria: 'Seleccionar archivo binario',
    importBinaryBtn: 'Importar Archivo Binario',
    fileReadError: 'No se pudo leer el archivo seleccionado.',
    inputsSectionAria: 'Entradas sincronizadas en tiempo real',
    binaryLabel: 'Binario (0b)',
    hexLabel: 'Hexadecimal (0x)',
    decimalLabel: 'Decimal (Entero)',
    floatLabel: (w) => `Float IEEE-754 (${w === 64 ? '64b' : '32b'})`,
    utf8Label: 'Texto UTF-8 / ASCII',
    invalidBin: 'Binario inválido',
    invalidHex: 'Hexadecimal inválido',
    invalidDec: 'Decimal inválido',
    invalidFloat: 'Float inválido',
    largeBufferNote:
      'Búfer extendido (mostrando vista previa de los primeros 256 bytes). Edita bytes o bits directamente en el sector inferior.',
    sectorTitle: (bFmt, cFmt, bitsFmt) => `Sector de Datos (${bFmt} · ${cFmt} B · ${bitsFmt})`,
    interactiveMatrixTitle: (totalBits) => `Matriz Interactiva de Bits (${totalBits} bits)`,
    bitWeight: 'Peso',
    bitMask: 'Máscara',
    bitField: 'Campo',
    selectByteHint: 'Selecciona un byte abajo para editar sus 8 bits en tiempo real',
    clickDragHint: 'Haz clic o arrastra sobre los bits para alternar entre 0 y 1',
    orderBigEndian: 'Orden: MSB → LSB (Big-Endian)',
    orderLittleEndian: 'Orden: MSB → LSB (Memoria Little-Endian)',
    byteLabel: (memOffset, msb, lsb) => `Byte ${memOffset} (b${msb}–b${lsb})`,
    removeByteBtn: 'Eliminar',
    sectorLabel: (cur, tot) => `Sector ${cur.toLocaleString('es-ES')}/${tot.toLocaleString('es-ES')}`,
    jumpOffsetAria: 'Ir a desplazamiento hexadecimal o decimal',
    goBtn: 'Ir',
    startBtn: 'Inicio',
    prevBtn: 'Anterior',
    nextBtn: 'Siguiente',
    endBtn: 'Fin',
    mappedBitfieldsTitle: 'Campos de Bits Mapeados',
    invertBtn: 'Invertir (~NOT)',
    swapBytesBtn: 'Intercambiar Bytes',
    fillZeroBtn: 'Poner a 0',
    fillOnesBtn: 'Llenar (1)',
    randomBtn: 'Aleatorio',
    bitwiseLabLabel: 'Operación Lógica (A op B):',
    operandFormatAria: 'Formato del operando B',
    operandValueAria: 'Valor del operando B',
    operandPlaceholder: 'Operando B',
    resultLabel: 'Resultado:',
    applyToABtn: 'Aplicar a A',
    invalidOperand: 'Operando inválido',
    oscAria: (name) => `Osciloscopio y analizador lógico de ${name}`,
    oscTitle: 'Historial Temporal y Canales Lógicos (b7–b0)',
    minLabel: 'Mín',
    maxLabel: 'Máx',
    nowLabel: 'Actual',
    clearTraceBtn: 'Limpiar Traza',
    numericTrend: (count) => `Tendencia Numérica (${count} muestras)`,
    logicAnalyzerTitle: 'Analizador Lógico (Byte Inferior)',
    interpTitle: 'Interpretaciones en Tiempo Real',
    nlTranslationTitle: 'Traducción a Lenguaje Natural',
    explainBtn: 'Explicar',
    pdfReportBtn: 'Informe PDF',
    pdfGuideBtn: 'Guía PDF',
    bitsOne: 'Bits en 1',
    bitsZero: 'Bits en 0',
    densityLabel: 'Densidad',
    parityLabel: 'Paridad',
    parityEven: 'Par',
    parityOdd: 'Impar',
    unsignedIntLabel: (bits) => `Entero Sin Signo (uint${bits})`,
    signedIntLabel: (bits) => `Complemento a 2 (int${bits})`,
    uint8LsbLabel: 'uint8 / int8 (LSB)',
    float32Title: 'Punto Flotante IEEE 754 (Float32)',
    float64Title: 'Punto Flotante IEEE 754 (Float64)',
    copyLabel: 'Copiar',
    copiedLabel: 'Copiado',
    copyItemTitle: (label) => `Copiar ${label}`,
    expLabel: 'Exp',
    mantLabel: 'Mant',
    binaryFullLabel: 'Binario Completo (Agrupado 4b)',
    hexMemLabel: 'Hexadecimal (Bytes en Memoria)',
    octalLabel: 'Octal',
    base64Label: 'Base64',
    utf8TextLabel: 'Texto UTF-8 / ASCII',
    utf8StatsSummary: (bytes, chars) => `${bytes} B · ${chars} car. (UTF-8 / ASCII)`,
    emptyLabel: '(vacío)',
    endianCompareTitle: 'Comparación de Orden de Bytes (Endianness)',
    bigEndianNetwork: 'Big-Endian (Red)',
    littleEndianArch: 'Little-Endian (x86/ARM)',
    ipv4Label: 'Dirección IPv4',
    rgbaLabel: 'Muestra RGB/RGBA',
    byteTableTitle: (shown, total) => `Tabla Byte a Byte (${shown} de ${total})`,
    modalTitle: 'Crear Nueva Variable Binaria',
    closeModalAria: 'Cerrar ventana',
    varNameLabel: 'Nombre de la Variable',
    varNamePlaceholder: 'Ej: Sensor Presión, Bandera Red',
    categoryLabel: 'Categoría',
    categoryPlaceholder: 'Telemetría, Protocolo...',
    defaultCategory: 'Personalizada',
    defaultVarPrefix: 'Variable',
    bitWidthLabel: 'Ancho en Bits',
    opt8b: '8 bits (1 byte)',
    opt16b: '16 bits (2 bytes)',
    opt32b: '32 bits (4 bytes)',
    opt64b: '64 bits (8 bytes)',
    optBytes: 'Libre (Búfer de Bytes)',
    endianModalLabel: 'Orden de Bytes (Endianness)',
    optBigEndian: 'Big-Endian (MSB primero)',
    optLittleEndian: 'Little-Endian (LSB primero)',
    initialValueLabel: 'Valor Inicial',
    behaviorLabel: 'Comportamiento en Tiempo Real',
    cancelBtn: 'Cancelar',
    createVarBtn: 'Crear Variable',
    chatAria: 'Chatbot de Explicación',
    chatTitle: 'Chatbot de Explicación',
    newChatTitle: 'Nueva conversación',
    closePanelTitle: 'Cerrar panel',
    chatTabExplain: 'Explicaciones',
    chatTabSearch: 'Búsqueda Web',
    webSearchToggleTitle: 'Incluir búsqueda en tiempo real en Google Search',
    webOn: 'Web Activa',
    webOff: 'Web Off',
    statusOffline: 'Sin conexión',
    statusReconnect: 'Reconectar',
    statusConnected: 'Conectado',
    styleLabel: 'Estilo:',
    styleDidactic: 'Didáctico',
    styleStepByStep: 'Paso a Paso',
    styleTechnical: 'Técnico',
    readyToExplain: 'Variable lista para explicar',
    explainNowBtn: (name) => `Explicar ${name} ahora`,
    chooseFocusLabel: 'O elige un enfoque de explicación:',
    chatEmptyHint:
      'También puedes preguntar sobre cualquier concepto binario, bit específico (ej: "¿por qué el bit 7 cambia el signo?") o pegar una expresión bitwise abajo.',
    youLabel: 'Tú',
    tutorLabel: 'Tutor BitScope',
    preparingExplanation: 'Preparando explicación...',
    consultedSources: 'Fuentes consultadas',
    retryBtn: 'Intentar de nuevo',
    chipExplainCurrent: 'Explicar variable actual',
    chipPracticalExample: 'Ejemplo práctico',
    chipStepByStep: 'Cálculo paso a paso',
    chipPracticalPrompt: 'Dame un ejemplo práctico de dónde aparece este formato binario en el mundo real.',
    chatInputPlaceholder: 'Pide una explicación sobre bits, máscaras, float, texto...',
    chatInputAria: 'Pregunta para el chatbot de explicación',
    sendAria: 'Enviar pregunta',
    codeBlockFallbackLang: 'código / bits',
    searchInputPlaceholder: 'Buscar estándar técnico (ej: IEEE 754, bus CAN)...',
    searchInputAria: 'Consulta Google Search',
    searchingBtn: 'Buscando...',
    searchBtn: 'Buscar',
    searchActiveVarBtn: (name, hex) => `Buscar variable activa: ${name} (${hex})`,
    searchingStatus: 'Consultando Google Search...',
    explainInChatBtn: 'Explicar en el Chat',
    searchQueriesLabel: 'Consultas:',
    searchResultsLabel: (count) => `Resultados y Fuentes (${count})`,
    searchEmptyHint:
      'Usa la barra superior para buscar normas, hojas de datos o protocolos técnicos en Google Search con enlaces verificados.',
    offlineError: 'Sin conexión a internet en el navegador.',
    tempFetchError: 'Error temporal de conexión con el servidor. Haz clic en Intentar de nuevo.',
    explainPromptForVar: (name, hex, bits) =>
      `Explica claramente en español qué representa la variable "${name}" (${hex}, ${bits} bits) y cómo sus bits forman las interpretaciones mostradas.`,
    stepPromptForVar: (bin, hex, unsigned, signed) =>
      `Muestra paso a paso en español cómo convertir el patrón binario actual (${bin}) a hexadecimal (${hex}) y decimal (${unsigned} sin signo / ${signed} en complemento a 2).`,
    bitfieldsPromptForVar: (name) =>
      `Explica en español cada campo de bits mapeado en "${name}" y qué significan sus estados actuales (0 o 1).`,
    floatPromptForVar: (formatted) =>
      `Explica en español cómo los 32 bits actuales forman el número Float32 ${formatted} según IEEE-754 (bit de signo, exponente con sesgo 127 y mantisa).`,
    endianPromptForVar: (name, bigHex, littleHex) =>
      `Explica en español por qué los mismos bytes de "${name}" valen ${bigHex} en Big-Endian y ${littleHex} en Little-Endian, y dónde se usa cada orden.`,
    ipv4PromptForVar: (name, ipv4) =>
      `Explica en español cómo los 4 bytes de "${name}" forman la dirección IPv4 ${ipv4}.`,
    rgbaPromptForVar: (name, colorHex) =>
      `Explica en español cómo los bytes de "${name}" representan los canales de color ${colorHex}.`,
    searchVarPrompt: (name, hex, bits) =>
      `Explica y busca referencias en la web en español sobre "${name}" (${hex}, ${bits} bits)`,
    promptLabels: {
      explainVar: 'Explicar esta variable en lenguaje natural',
      stepByStep: '¿Cómo calcular este valor paso a paso?',
      bitfields: 'Explicar cada campo de bits (registro)',
      float32: 'Descomponer IEEE-754 Float32 (Signo, Exponente, Mantisa)',
      endianness: 'Comparar Big-Endian vs Little-Endian aquí',
      ipv4: 'Explicar octetos IPv4',
      rgba: 'Explicar canales de color RGBA',
    },
    streamLockedBadge: 'Flujo bloqueado',
    lockStreamBtn: 'Bloquear Flujo',
    unlockStreamBtn: 'Desbloquear Flujo',
    streamLockedTitle: 'Flujo bloqueado tras ordenar/exportar. Haz clic para desbloquear.',
    sort10AndLockBtn: 'Ordenar 10 primeros y Bloquear flujo',
    sorted10Title: '10 Primeros Números Ordenados',
    sorted10SourceHistory: 'Muestras iniciales del flujo',
    sorted10SourceBytes: 'Primeros bytes del búfer',
    originalOrderLabel: 'Orden original',
    ascendingOrderLabel: 'Orden creciente',
    streamLockedNotice: 'Los 10 primeros números fueron ordenados y el flujo en tiempo real quedó bloqueado.',
    sorted10ChatPrompt: (name, original, sorted) =>
      `Analiza y explica en español los 10 primeros números de "${name}" tras el ordenamiento creciente (y bloqueo del flujo):\n- Originales (10 primeros): [${original.join(', ')}]\n- Ordenados (creciente): [${sorted.join(', ')}]`,
    stopwatchAria: 'Cronómetro de tiempo',
    stopwatchStartTitle: 'Iniciar cronómetro',
    stopwatchPauseTitle: 'Pausar cronómetro',
    stopwatchResetTitle: 'Reiniciar cronómetro',
  },
};
