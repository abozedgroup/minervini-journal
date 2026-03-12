import { defaultPhases } from './storage';

const ENTRY_ITEMS = [
  'الاختراق بحجم 2x فوق المتوسط',
  'السوق العام (NASDAQ/SP500) إيجابي',
  'الوقت مناسب (أول 30 دقيقة)',
  'لا إعلانات أرباح خلال أسبوعين',
  'حجم المركز محسوب',
];

/** Normalize strategy to a shape we can read from (supports formData legacy and new technical) */
function getTechnical(strategy) {
  if (strategy.technical && Array.isArray(strategy.technical.ma)) return strategy.technical;
  const t = strategy.formData?.technical || {};
  const ma = strategy.technical?.ma || [
    { enabled: !!t.priceAbove1, label: 'السعر فوق', value: t.ma1 || '200 EMA' },
    { enabled: !!t.priceAbove2, label: 'السعر فوق', value: t.ma2 || '50 EMA' },
    { enabled: !!t.ema50Above, label: 'EMA 50 فوق EMA', value: t.ema50Ma || '200' },
    { enabled: !!t.ema10Above, label: 'EMA 10 فوق EMA', value: t.ema10Ma || '21' },
    { enabled: !!t.ema200Rising, label: '200 EMA صاعد منذ', value: t.ema200Weeks || '4 أسابيع' },
  ];
  return {
    ma: Array.isArray(ma) ? ma : [],
    rsi: strategy.technical?.rsi || { enabled: !!(t.rsiMin != null || t.rsiMax != null), min: t.rsiMin ?? 50, max: t.rsiMax ?? 75 },
    volume: strategy.technical?.volume || {
      breakout: { enabled: !!t.volumeBreakoutPct, value: Number(t.volumeBreakoutPct) || 40 },
      dryUp: { enabled: !!t.volumeDryUp },
      obv: { enabled: !!t.obvRising },
    },
    patterns: (strategy.technical?.patterns ?? t.patterns) || [],
    rsRating: strategy.technical?.rsRating || { enabled: !!t.rsToggle, value: t.rsValue ?? 80 },
    customIndicators: (strategy.technical?.customIndicators ?? t.customIndicators) || [],
  };
}

/** Build trend + pattern + entry phases from strategy. Preserve existing checks where item labels match. */
export function buildChecklistFromStrategy(strategy, existingPhases = null) {
  const tech = getTechnical(strategy);

  // TREND: ma, rsi, rsRating, volume.dryUp
  const trendItems = [];
  const trendChecks = [];
  (tech.ma || []).forEach((r) => {
    if (r.enabled) {
      const label = `${r.label} ${r.value}`;
      trendItems.push(label);
      trendChecks.push(matchCheck(existingPhases?.trend, label));
    }
  });
  if (tech.rsi?.enabled) {
    trendItems.push(`RSI بين ${tech.rsi.min} و ${tech.rsi.max}`);
    trendChecks.push(matchCheck(existingPhases?.trend, `RSI بين ${tech.rsi.min} و ${tech.rsi.max}`));
  }
  if (tech.rsRating?.enabled) {
    trendItems.push(`RS Rating ≥ ${tech.rsRating.value}`);
    trendChecks.push(matchCheck(existingPhases?.trend, `RS Rating ≥ ${tech.rsRating.value}`));
  }
  if (tech.volume?.dryUp?.enabled) {
    trendItems.push('Volume Dry-Up مكتمل');
    trendChecks.push(matchCheck(existingPhases?.trend, 'Volume Dry-Up مكتمل'));
  }

  // PATTERN: patterns, volume.breakout, customIndicators
  const patternItems = [];
  const patternChecks = [];
  (tech.patterns || []).forEach((p) => {
    patternItems.push(`نموذج ${p} مكتمل`);
    patternChecks.push(matchCheck(existingPhases?.pattern, `نموذج ${p} مكتمل`));
  });
  if (tech.volume?.breakout?.enabled) {
    patternItems.push(`حجم الاختراق +${tech.volume.breakout.value}% فوق المتوسط`);
    patternChecks.push(matchCheck(existingPhases?.pattern, `حجم الاختراق +${tech.volume.breakout.value}% فوق المتوسط`));
  }
  (tech.customIndicators || []).filter((i) => i.enabled).forEach((i) => {
    const name = (i.customName || i.indicator || '').trim() || 'مؤشر مخصص';
    const label = `${name} ${(i.condition || '')} ${(i.value || '')}`.trim() || 'مؤشر مخصص';
    patternItems.push(label);
    patternChecks.push(matchCheck(existingPhases?.pattern, label));
  });

  // ENTRY: always fixed
  const entryChecks = ENTRY_ITEMS.map((label, i) => (existingPhases?.entry?.checks?.[i] ?? false));

  return {
    trend: {
      label: 'الاتجاه',
      items: trendItems.length ? trendItems : [],
      checks: trendItems.length ? trendChecks : [],
      fromStrategy: true,
    },
    pattern: {
      label: 'النموذج',
      items: patternItems.length ? patternItems : [],
      checks: patternItems.length ? patternChecks : [],
      fromStrategy: true,
    },
    entry: {
      label: 'الدخول',
      items: ENTRY_ITEMS,
      checks: entryChecks,
      fromStrategy: false,
    },
  };
}

function matchCheck(phase, label) {
  if (!phase?.items || !phase?.checks) return false;
  const i = phase.items.indexOf(label);
  return i >= 0 ? !!phase.checks[i] : false;
}

/** Get summary for quick reference: technical, fundamental, exit (for display in StockDetail) */
export function getStrategySummary(strategy) {
  const tech = getTechnical(strategy);
  const fund = strategy.fundamental || strategy.formData?.fundamental || {};
  const risk = strategy.risk || strategy.formData?.risk || {};
  const exit = strategy.exitRules || {};

  const technical = [];
  (tech.ma || []).filter((r) => r.enabled).forEach((r) => technical.push(`✓ ${r.label} ${r.value}`));
  if (tech.rsRating?.enabled) technical.push(`✓ RS Rating ≥ ${tech.rsRating.value}`);
  if (tech.rsi?.enabled) technical.push(`✓ RSI ${tech.rsi.min}-${tech.rsi.max}`);
  (tech.patterns || []).forEach((p) => technical.push(`✓ ${p}`));
  if (tech.volume?.breakout?.enabled) technical.push(`✓ حجم اختراق +${tech.volume.breakout.value}%`);
  if (tech.volume?.dryUp?.enabled) technical.push('✓ Volume Dry-Up');
  (tech.customIndicators || []).filter((i) => i.enabled).forEach((i) => technical.push(`✓ ${(i.customName || i.indicator || 'مؤشر مخصص')} ${i.condition || ''} ${i.value || ''}`.trim()));

  const fundamental = [];
  if (fund.eps?.quarterlyGrowth?.enabled) fundamental.push(`✓ نمو EPS فصلي ≥ ${fund.eps.quarterlyGrowth.value}%`);
  if (fund.eps?.annualGrowth?.enabled) fundamental.push(`✓ نمو EPS سنوي ≥ ${fund.eps.annualGrowth.value}%`);
  if (fund.eps?.acceleration?.enabled) fundamental.push('✓ تسارع نمو EPS');
  if (fund.eps?.beatEstimates?.enabled) fundamental.push(`✓ EPS فاق التوقعات ≥ ${fund.eps.beatEstimates.value}%`);
  if (fund.revenue?.quarterlyGrowth?.enabled) fundamental.push(`✓ نمو إيرادات فصلي ≥ ${fund.revenue.quarterlyGrowth.value}%`);
  if (fund.revenue?.annualGrowth?.enabled) fundamental.push(`✓ نمو إيرادات سنوي ≥ ${fund.revenue.annualGrowth.value}%`);
  if (fund.revenue?.acceleration?.enabled) fundamental.push('✓ تسارع نمو الإيرادات');
  if (fund.margins?.netMargin?.enabled) fundamental.push(`✓ هامش صافي ≥ ${fund.margins.netMargin.value}%`);
  if (fund.margins?.grossMargin?.enabled) fundamental.push(`✓ هامش إجمالي ≥ ${fund.margins.grossMargin.value}%`);
  if (fund.margins?.netMarginImproving?.enabled) fundamental.push('✓ هامش صافي في تحسن');
  if (fund.balance?.deRatio?.enabled) fundamental.push(`✓ D/E ≤ ${fund.balance.deRatio.value}`);
  if (fund.balance?.float?.enabled) fundamental.push(`✓ Float ≤ ${fund.balance.float.value} مليون`);
  if (fund.balance?.currentRatio?.enabled) fundamental.push(`✓ نسبة سيولة ≥ ${fund.balance.currentRatio.value}`);
  if (fund.institutional?.ownership?.enabled) fundamental.push(`✓ ملكية مؤسسيين ≥ ${fund.institutional.ownership.value}%`);
  if (fund.institutional?.increasing?.enabled) fundamental.push('✓ المؤسسيون يزيدون ملكيتهم');
  if (fund.institutional?.newFunds?.enabled) fundamental.push(`✓ صناديق جديدة ≥ ${fund.institutional.newFunds.value}`);
  if (fund.earnings?.recentWeeks?.enabled) fundamental.push(`✓ آخر نتائج منذ ≤ ${fund.earnings.recentWeeks.value} أسبوع`);
  if (fund.earnings?.daysToNext?.enabled) fundamental.push(`✓ موعد النتائج بعد ≥ ${fund.earnings.daysToNext.value} يوم`);
  if (fund.earnings?.roe?.enabled) fundamental.push(`✓ ROE ≥ ${fund.earnings.roe.value}%`);
  (fund.customRules || []).filter((r) => r.enabled).forEach((r) => fundamental.push(`✓ ${r.name || 'قاعدة مخصصة'}`));

  const exitLines = [];
  if (Array.isArray(exit.partialExits)) {
    exit.partialExits.filter((p) => p.enabled).forEach((p) => exitLines.push(`✓ خروج ${p.pct}% عند +${p.atR}R`));
    (exit.behaviorExits || []).filter((b) => b.enabled).forEach((b) => exitLines.push(`✓ ${b.text}`));
    exitLines.push(`Min R:R ${exit.minRR ?? risk?.minRR ?? 3}:1`);
  } else {
    const stop = exit.stop || {};
    if (stop.underLastContraction?.enabled) exitLines.push('✓ Stop تحت آخر تضيق');
    if (stop.breakEMA?.enabled) exitLines.push(`✓ Stop عند كسر ${stop.breakEMA.value}`);
    if (stop.pctFromEntry?.enabled) exitLines.push(`✓ Stop عند هبوط ${stop.pctFromEntry.value}% من الدخول`);
    if (stop.peakDrop?.enabled) exitLines.push(`✓ Stop عند هبوط ${stop.peakDrop.value}% من القمة`);
    if (stop.custom?.enabled && stop.custom.text) exitLines.push(`✓ ${stop.custom.text}`);
    const profit = exit.profit || {};
    (profit.partialExits || []).filter((p) => p.enabled).forEach((p) => exitLines.push(`✓ خروج ${p.pct}% عند ${p.atR}R`));
    if (profit.fullExitAtR?.enabled) exitLines.push(`✓ خروج كامل عند ${profit.fullExitAtR.value}R`);
    if (profit.trailingStop?.enabled) exitLines.push(`✓ Trailing بعد ${profit.trailingStop.afterR}R احمِ ${profit.trailingStop.protectPct}%`);
    if (profit.maxDays?.enabled) exitLines.push(`✓ لا تحتفظ أكثر من ${profit.maxDays.value} يوم`);
    if (profit.closeBeforeEarnings?.enabled) exitLines.push(`✓ أغلق قبل الإعلان بـ ${profit.closeBeforeEarnings.value} يوم`);
    if (profit.peakDrawdown?.enabled) exitLines.push(`✓ أغلق إذا تراجع ${profit.peakDrawdown.value}% من القمة`);
    if (profit.custom?.enabled && profit.custom.text) exitLines.push(`✓ ${profit.custom.text}`);
    exitLines.push(`Min R:R ${risk.minRR ?? 2}:1 | Max Risk ${risk.maxRiskPct ?? 2}% | Max Trades ${risk.maxOpenTrades ?? 5}`);
  }

  return { technical, fundamental, exit: exitLines };
}
