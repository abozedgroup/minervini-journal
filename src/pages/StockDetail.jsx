import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { loadWatchlist, loadData, saveData, migrateStock, defaultNotes, defaultPhases } from '../utils/storage';
import { calcShares } from '../utils/calculations';
import { calcPhaseReadiness } from '../utils/watchlistModel';
import { buildChecklistFromStrategy, getStrategySummary } from '../utils/strategyChecklist';
import { defaultSettings } from '../utils/portfolioUtils';
import RichEditor from '../components/editor/RichEditor';
import { useToast } from '../components/ui/Toast';
import { useStockData } from '../hooks/useStockData';

const NOTE_TABS = [
  { key: 'chart', label: '📊 تحليل الشارت', placeholder: 'سجّل تحليلك الفني... الاتجاه، النموذج، مستويات الدعم والمقاومة، الملاحظات على الحجم...' },
  { key: 'financial', label: '💰 التحليل المالي', placeholder: 'EPS نمو، الإيرادات، الهامش، المؤسسيون، الديون...' },
  { key: 'daily', label: '📅 يوميات السهم', placeholder: 'اليوم رأيت السهم...' },
  { key: 'sources', label: '🔗 مصادر', placeholder: 'روابط مقالات، تغريدات، تقارير...' },
];

function getNoteContent(notes, key) {
  const v = notes?.[key];
  if (v && typeof v === 'object' && v.type === 'doc') return v;
  if (typeof v === 'string' && v.trim()) return v;
  return null;
}

export default function StockDetail({ user }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const username = user?.username || '';
  const settings = username ? (loadData(username, 'settings', defaultSettings()) || defaultSettings()) : defaultSettings();
  const portfolioSize = settings?.portfolioSize ?? user?.portfolioSize ?? 0;
  const { showToast } = useToast();

  const [watchlist, setWatchlist] = useState([]);
  const [strategies, setStrategies] = useState([]);
  const [stock, setStock] = useState(null);
  const [noteTab, setNoteTab] = useState('chart');
  const [showReadyBanner, setShowReadyBanner] = useState(false);
  const [summaryCollapsed, setSummaryCollapsed] = useState(true);
  const [activeStrategyIndex, setActiveStrategyIndex] = useState(0);
  const sepaFilledRef = useRef(false);

  const { data: stockApiData, loading: stockDataLoading } = useStockData(stock?.ticker);

  const saveStock = useCallback(
    (updated) => {
      const next = watchlist.map((s) => (String(s.id) === String(id) ? { ...s, ...updated, lastUpdated: new Date().toISOString() } : s));
      setWatchlist(next);
      saveData(username, 'watchlist', next);
      setStock((prev) => (prev ? { ...prev, ...updated, lastUpdated: new Date().toISOString() } : null));
    },
    [username, watchlist, id]
  );

  const updateNote = useCallback(
    (tabKey, json) => {
      const notes = { ...(stock?.notes || defaultNotes()), [tabKey]: json };
      saveStock({ notes });
    },
    [stock, saveStock]
  );

  const togglePhaseCheck = useCallback(
    (phase, index) => {
      if (!stock?.phases) return;
      const phases = JSON.parse(JSON.stringify(stock.phases));
      if (phases[phase]?.checks && Array.isArray(phases[phase].checks)) {
        phases[phase].checks[index] = !phases[phase].checks[index];
        const { readiness } = calcPhaseReadiness(phases);
        saveStock({ phases, readiness });
      }
    },
    [stock, saveStock]
  );

  const moveToReady = useCallback(() => {
    saveStock({ status: 'ready' });
    setShowReadyBanner(false);
    showToast(`✅ تم نقل ${stock?.ticker || ''} إلى قائمة جاهز للدخول`);
    navigate('/watchlist', { state: { tab: 'ready' } });
  }, [saveStock, navigate, stock?.ticker, showToast]);

  const moveToWatching = useCallback(() => {
    saveStock({ status: 'watching' });
    showToast('تم إرجاع السهم إلى المراقبة');
  }, [saveStock, showToast]);

  const handleExecute = useCallback(() => {
    navigate('/watchlist', { state: { executeStockId: id, tab: 'open' } });
  }, [navigate, id]);

  const handleDelete = useCallback(() => {
    if (!window.confirm('حذف هذا السهم من القائمة؟')) return;
    const next = watchlist.filter((w) => String(w.id) !== String(id));
    saveData(username, 'watchlist', next);
    setWatchlist(next);
    navigate('/watchlist');
    showToast('تم حذف السهم من القائمة');
  }, [watchlist, id, username, navigate, showToast]);

  const addStrategy = useCallback(
    (strategyId) => {
      const strategy = strategies.find((s) => String(s.id) === String(strategyId));
      if (!strategy) return;
      const nextIds = [...(stock?.strategies || []), strategyId].filter((id, i, a) => a.indexOf(id) === i);
      const newPhases = buildChecklistFromStrategy(strategy, stock?.phases);
      const { readiness } = calcPhaseReadiness(newPhases);
      saveStock({ strategies: nextIds, phases: newPhases, readiness });
      setActiveStrategyIndex(nextIds.length - 1);
      showToast(`✅ تم ربط ${strategy.name}`);
    },
    [strategies, stock, saveStock, showToast]
  );

  const removeStrategy = useCallback(
    (strategyId) => {
      const nextIds = (stock?.strategies || []).filter((sid) => String(sid) !== String(strategyId));
      let newPhases;
      if (nextIds.length === 0) {
        newPhases = JSON.parse(JSON.stringify(defaultPhases));
      } else {
        const nextStrategy = strategies.find((s) => String(s.id) === String(nextIds[0]));
        newPhases = nextStrategy ? buildChecklistFromStrategy(nextStrategy, stock?.phases) : JSON.parse(JSON.stringify(defaultPhases));
      }
      const { readiness } = calcPhaseReadiness(newPhases);
      saveStock({ strategies: nextIds, phases: newPhases, readiness });
      setActiveStrategyIndex(0);
      showToast('تم إزالة الاستراتيجية');
    },
    [strategies, stock, saveStock, showToast]
  );

  const switchStrategyTab = useCallback(
    (index) => {
      setActiveStrategyIndex(index);
      const linked = (stock?.strategies || []).map((sid) => strategies.find((s) => String(s.id) === String(sid))).filter(Boolean);
      const strategy = linked[index];
      if (!strategy) return;
      const newPhases = buildChecklistFromStrategy(strategy, stock?.phases);
      const { readiness } = calcPhaseReadiness(newPhases);
      saveStock({ phases: newPhases, readiness });
    },
    [stock, strategies, saveStock]
  );

  useEffect(() => {
    sepaFilledRef.current = false;
  }, [id]);

  useEffect(() => {
    if (!username) return;
    setWatchlist(loadWatchlist(username));
    setStrategies(loadData(username, 'strategies', []) || []);
  }, [username]);

  useEffect(() => {
    if (!id || !watchlist.length) {
      setStock(null);
      return;
    }
    const found = watchlist.find((s) => String(s.id) === String(id));
    setStock(found ? migrateStock(found) : null);
  }, [id, watchlist]);

  useEffect(() => {
    if (!stock?.phases) return;
    const { trendScore, patternScore } = calcPhaseReadiness(stock.phases);
    const shouldShow = trendScore >= 0.8 && patternScore >= 0.8 && stock.status !== 'ready';
    setShowReadyBanner(shouldShow);
  }, [stock?.phases, stock?.status]);

  useEffect(() => {
    if (!stockApiData?.sepa || !stock?.phases?.trend?.checks || sepaFilledRef.current) return;
    const s = stockApiData.sepa;
    const map = [
      s.price_above_ema200,
      s.ema200_trending_up,
      s.ema50_above_ema200,
      s.price_above_ema50,
      s.near_52w_high,
    ];
    const currentChecks = Array.isArray(stock.phases?.trend?.checks) ? stock.phases.trend.checks : [];
    const newChecks = currentChecks.map((c, i) => (map[i] !== undefined ? map[i] : c));
    if (JSON.stringify(newChecks) !== JSON.stringify(currentChecks)) {
      saveStock({ phases: { ...stock.phases, trend: { ...stock.phases.trend, checks: newChecks } } });
      sepaFilledRef.current = true;
    }
  }, [stockApiData, stock?.phases, saveStock]);

  if (!username) return null;
  if (watchlist.length > 0 && !stock) {
    return (
      <div className="p-6">
        <button type="button" onClick={() => navigate('/watchlist')} className="text-gold mb-4">← رجوع</button>
        <p className="text-muted">السهم غير موجود.</p>
      </div>
    );
  }
  if (!stock) {
    return (
      <div className="p-6">
        <p className="text-muted">جاري التحميل...</p>
      </div>
    );
  }

  const notes = stock.notes || defaultNotes();
  const phases = stock.phases || defaultPhases;
  const { trendScore, patternScore, readiness, trendDone, trendTotal, patternDone, patternTotal } = calcPhaseReadiness(phases);
  const plan = stock.plan || {};
  const trigger = plan.pivot ?? stock.trigger ?? 0;
  const stop = plan.stop ?? stock.stop ?? 0;
  const riskPerShare = trigger > 0 && stop < trigger ? trigger - stop : 0;
  const riskPct = Math.min(5, plan.riskPct ?? stock.riskPct ?? 2);
  const entryPlanMethod = (plan.rrMode ?? stock.entryPlanMethod) || 'resistance';
  const resistancePriceNum = typeof plan.resistance === 'number' && plan.resistance > 0 ? plan.resistance : (typeof stock.resistancePrice === 'number' && stock.resistancePrice > 0 ? stock.resistancePrice : null);
  const rrManual = typeof plan.rrManual === 'number' && plan.rrManual > 0 ? plan.rrManual : (typeof stock.rrManual === 'number' && stock.rrManual > 0 ? stock.rrManual : null);
  let rr = null;
  let targetPrice = null;
  if (entryPlanMethod === 'resistance' && resistancePriceNum != null && riskPerShare > 0) {
    rr = parseFloat(((resistancePriceNum - trigger) / riskPerShare).toFixed(1));
    targetPrice = resistancePriceNum;
  } else if (entryPlanMethod === 'manual' && rrManual != null && riskPerShare > 0) {
    rr = rrManual;
    targetPrice = parseFloat((trigger + rrManual * riskPerShare).toFixed(2));
  } else if (rrManual != null && riskPerShare > 0) {
    rr = rrManual;
    targetPrice = parseFloat((trigger + rrManual * riskPerShare).toFixed(2));
  }
  const distancePct = trigger > 0 && targetPrice != null ? parseFloat((((targetPrice - trigger) / trigger) * 100).toFixed(1)) : null;
  const shares = calcShares(portfolioSize, riskPct, trigger, stop);
  const riskAmount = riskPerShare * shares;
  const positionValue = shares * trigger;
  const positionPct = portfolioSize > 0 ? (positionValue / portfolioSize) * 100 : 0;
  const linkedStrategies = (stock.strategies || []).map((sid) => strategies.find((s) => String(s.id) === String(sid))).filter(Boolean);
  const linkedStrategy = linkedStrategies[0];
  const rrDisplay = rr != null ? `${rr}:1` : null;
  const rrClass = rr == null ? 'text-muted' : rr >= 3 ? 'text-teal' : rr >= 2 ? 'text-gold' : 'text-red';
  const rrMsg = rr == null ? 'أدخل القيم أعلاه' : rr >= 3 ? '✓ ممتاز' : rr >= 2 ? '✓ مقبول — الحد الأدنى لمينيرفيني' : '⚠️ ضعيف — مينيرفيني لا يدخل';

  const circleColor = readiness >= 80 ? '#10b981' : readiness >= 50 ? '#f0b429' : '#ef4444';
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const strokeDash = (readiness / 100) * circumference;

  const statusLabel = stock.status === 'open' ? 'مفتوحة' : stock.status === 'closed' ? 'مغلقة' : stock.status === 'ready' ? 'جاهز للدخول' : 'قيد المراقبة';

  return (
    <div className="min-h-screen p-4 md:p-6">
      {/* Topbar */}
      <header className="flex items-center justify-between gap-4 mb-6 flex-wrap">
        <button type="button" onClick={() => navigate('/watchlist')} className="text-gold hover:underline shrink-0">
          ← رجوع
        </button>
        <div className="flex items-center gap-3 flex-wrap">
          <span className="bg-gold/20 text-gold px-2 py-1 rounded font-mono text-sm">{stock.ticker}</span>
          <span className="text-fg font-medium">{stock.company}</span>
          <span className={`text-xs px-2 py-0.5 rounded ${stock.status === 'ready' ? 'bg-teal/20 text-teal' : stock.status === 'open' ? 'bg-teal/20 text-teal' : stock.status === 'closed' ? 'bg-s2 text-muted' : 'bg-s2 text-muted'}`}>
            {statusLabel}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-muted text-xs">الجاهزية</span>
          <svg width="60" height="60" className="rotate-[-90deg]">
            <circle cx="30" cy="30" r={radius} fill="none" stroke="#1e2438" strokeWidth="4" />
            <circle cx="30" cy="30" r={radius} fill="none" stroke={circleColor} strokeWidth="4" strokeDasharray={circumference} strokeDashoffset={circumference - strokeDash} strokeLinecap="round" />
          </svg>
          <span className="text-lg font-bold text-fg w-10 text-center">{readiness}%</span>
        </div>
      </header>

      {/* Phase transition buttons */}
      <div className="flex flex-wrap items-center gap-2 mb-4" dir="rtl">
        {stock.status === 'watching' && (
          <button
            type="button"
            onClick={() => navigate('/watchlist', { state: { openSmartEntryId: stock.id, tab: 'watching' } })}
            className="px-4 py-2 rounded-lg bg-gold text-black font-bold text-sm hover:bg-gold/90"
          >
            جاهز للدخول 🎯
          </button>
        )}
        {stock.status === 'ready' && (
          <>
            <button
              type="button"
              onClick={() => navigate('/watchlist', { state: { executeStockId: stock.id, tab: 'open' } })}
              className="px-4 py-2 rounded-lg bg-teal text-black font-bold text-sm hover:bg-teal/90"
            >
              دخلت الصفقة 📈
            </button>
            <button
              type="button"
              onClick={() => navigate('/watchlist', { state: { openSmartEntryId: stock.id, tab: 'ready' } })}
              className="px-4 py-2 rounded-lg border border-border text-muted text-sm hover:bg-s2"
            >
              ← تعديل الخطة
            </button>
          </>
        )}
        {stock.status === 'open' && (
          <button
            type="button"
            onClick={() => navigate('/watchlist', { state: { closeTradeId: stock.id, tab: 'open' } })}
            className="px-4 py-2 rounded-lg border border-red-500/50 text-red-400 text-sm hover:bg-red-500/10"
          >
            إغلاق الصفقة ✋
          </button>
        )}
        {stock.status === 'closed' && (
          <button
            type="button"
            onClick={() => navigate('/stats')}
            className="px-4 py-2 rounded-lg border border-border text-muted text-sm hover:bg-s2"
          >
            عرض التقرير 📊
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-5">
        {/* LEFT — Notes */}
        <div>
          <div className="flex gap-2 border-b border-border pb-2 mb-2">
            {NOTE_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setNoteTab(t.key)}
                className={`px-3 py-1.5 rounded-lg text-sm ${noteTab === t.key ? 'bg-gold/20 text-gold border border-gold/50' : 'text-muted hover:text-fg border border-transparent'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="min-h-[350px]">
            {NOTE_TABS.map((t) => (
              <div key={t.key} className={noteTab === t.key ? '' : 'hidden'}>
                <RichEditor
                  content={getNoteContent(notes, t.key)}
                  onChange={(json) => updateNote(t.key, json)}
                  placeholder={t.placeholder}
                />
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT */}
        <div className="space-y-4">
          {/* Section 1 — الاستراتيجيات */}
          <section className="bg-s1 border border-border rounded-xl p-4">
            <h3 className="text-fg font-medium mb-2">الاستراتيجيات المرتبطة</h3>
            <div className="flex flex-wrap gap-2 mb-2">
              {linkedStrategies.map((s, idx) => (
                <span key={s.id} className="inline-flex items-center gap-1 bg-gold/20 text-gold border border-gold/50 rounded-full px-2 py-0.5 text-sm">
                  <button type="button" onClick={() => switchStrategyTab(idx)} className={activeStrategyIndex === idx ? 'font-bold' : ''}>{s.name}</button>
                  <button type="button" onClick={() => removeStrategy(s.id)} className="hover:bg-gold/30 rounded pr-0.5">×</button>
                </span>
              ))}
              <select
                className="bg-s2 border border-border rounded px-2 py-1 text-sm text-fg"
                onChange={(e) => {
                  const v = e.target.value;
                  if (v) {
                    addStrategy(Number(v));
                    e.target.value = '';
                  }
                }}
                value=""
              >
                <option value="">+ إضافة استراتيجية</option>
                {strategies.filter((s) => !(stock.strategies || []).some((id) => String(id) === String(s.id))).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            {linkedStrategies.length > 0 && (() => {
              const activeStrategy = linkedStrategies[activeStrategyIndex];
              const summary = activeStrategy ? getStrategySummary(activeStrategy) : { technical: [], fundamental: [], exit: [] };
              return (
                <div className="mt-2">
                  <button type="button" onClick={() => setSummaryCollapsed(!summaryCollapsed)} className="text-muted text-sm flex items-center gap-1">
                    📋 ملخص {activeStrategy?.name} {summaryCollapsed ? '▾' : '▴'}
                  </button>
                  {!summaryCollapsed && activeStrategy && (
                    <div className="grid grid-cols-3 gap-2 mt-2 text-xs">
                      <div className="bg-s2 rounded p-2">
                        <p className="text-teal font-medium mb-1">الفني</p>
                        {summary.technical.length ? summary.technical.map((line, i) => <p key={i} className="text-teal/90">{line}</p>) : <p className="text-muted">—</p>}
                      </div>
                      <div className="bg-s2 rounded p-2">
                        <p className="text-blue-400 font-medium mb-1">المالي</p>
                        {summary.fundamental.length ? summary.fundamental.map((line, i) => <p key={i} className="text-blue-400/90">{line}</p>) : <p className="text-muted">—</p>}
                      </div>
                      <div className="bg-s2 rounded p-2">
                        <p className="text-gold font-medium mb-1">الخروج</p>
                        {summary.exit?.length ? summary.exit.map((line, i) => <p key={i} className="text-gold/90">{line}</p>) : <p className="text-muted">—</p>}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </section>

          {stockDataLoading && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 14px',
                background: 'var(--s2)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                fontSize: '0.75rem',
                color: 'var(--muted2)',
                marginBottom: 12,
              }}
            >
              <span className="animate-pulse inline-block w-2 h-2 rounded-full bg-gold" />
              جاري تحميل بيانات {stock?.ticker}...
            </div>
          )}

          {stockApiData && !stockDataLoading && (
            <div
              style={{
                background: 'var(--s2)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: '12px 14px',
                marginBottom: 12,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <span
                  style={{
                    fontSize: '0.58rem',
                    letterSpacing: '1.5px',
                    color: 'var(--muted)',
                    textTransform: 'uppercase',
                  }}
                >
                  البيانات الحية
                </span>
                <span
                  style={{
                    fontFamily: 'IBM Plex Mono',
                    fontSize: '1rem',
                    fontWeight: 700,
                    color: (stockApiData.changePct ?? 0) >= 0 ? 'var(--teal)' : 'var(--red)',
                  }}
                >
                  ${stockApiData.currentPrice}
                  <span style={{ fontSize: '0.7rem', marginRight: 6 }}>
                    {(stockApiData.changePct ?? 0) >= 0 ? '+' : ''}
                    {stockApiData.changePct ?? '—'}%
                  </span>
                </span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr 1fr',
                  gap: 6,
                  marginBottom: 10,
                }}
              >
                {[
                  ['RSI(14)', stockApiData.rsi?.rsi14, (stockApiData.rsi?.rsi14 >= 50 && stockApiData.rsi?.rsi14 <= 80) ? 'teal' : 'red'],
                  ['EMA 200', `$${stockApiData.moving_averages?.ema200}`, stockApiData.sepa?.price_above_ema200 ? 'teal' : 'red'],
                  ['EMA 50', `$${stockApiData.moving_averages?.ema50}`, stockApiData.sepa?.price_above_ema50 ? 'teal' : 'red'],
                  ['EMA 21', `$${stockApiData.moving_averages?.ema21}`, null],
                  ['حجم/MA', `${stockApiData.volume?.ratio}x`, stockApiData.volume?.ratio >= 1 ? 'teal' : 'red'],
                  ['52w High', `$${stockApiData.high52w}`, null],
                ].map(([label, val, color]) => (
                  <div key={label} style={{ background: 'var(--s3)', borderRadius: 6, padding: '6px 8px' }}>
                    <div style={{ fontSize: '0.52rem', color: 'var(--muted)', marginBottom: 2 }}>{label}</div>
                    <div
                      style={{
                        fontFamily: 'IBM Plex Mono',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: color ? `var(--${color})` : 'var(--text)',
                      }}
                    >
                      {val ?? '—'}
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {[
                  ['فوق EMA200', stockApiData.sepa?.price_above_ema200],
                  ['EMA200 صاعد', stockApiData.sepa?.ema200_trending_up],
                  ['EMA50>200', stockApiData.sepa?.ema50_above_ema200],
                  ['فوق EMA50', stockApiData.sepa?.price_above_ema50],
                  ['قرب القمة', stockApiData.sepa?.near_52w_high],
                  ['Volume Dry', stockApiData.sepa?.volume_dry_up],
                ].map(([label, val]) => (
                  <span
                    key={label}
                    style={{
                      fontSize: '0.6rem',
                      padding: '2px 7px',
                      borderRadius: 20,
                      background: val ? 'rgba(6,214,160,0.12)' : 'rgba(239,71,111,0.10)',
                      color: val ? 'var(--teal)' : 'var(--red)',
                      border: `1px solid ${val ? 'rgba(6,214,160,0.25)' : 'rgba(239,71,111,0.2)'}`,
                    }}
                  >
                    {val ? '✓' : '✗'} {label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Plan summary — when ready or open */}
          {(stock.status === 'ready' || stock.status === 'open') && trigger > 0 && stop > 0 && (
            <section className="bg-s1 border border-border rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-fg font-medium text-sm">ملخص الخطة</h3>
                <button
                  type="button"
                  onClick={() => navigate('/watchlist', { state: { tab: 'ready' } })}
                  className="text-gold text-xs hover:underline"
                >
                  تعديل الخطة →
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-muted">
                <div>Pivot</div>
                <div className="font-mono text-fg">${trigger}</div>
                <div>Stop</div>
                <div className="font-mono text-fg">${stop}</div>
                {rr != null && (
                  <>
                    <div>R:R</div>
                    <div className={`font-mono ${rr >= 3 ? 'text-teal' : rr >= 2 ? 'text-gold' : 'text-red'}`}>{rr}:1</div>
                  </>
                )}
                <div>الأسهم</div>
                <div className="font-mono text-fg">{shares}</div>
                <div>المخاطرة</div>
                <div className="font-mono text-fg">${riskAmount?.toFixed(0)} ({riskPct}%)</div>
              </div>
            </section>
          )}

          {/* Section 2 — Phase cards (dynamic from strategy or default) */}
          {linkedStrategies.length === 0 && (
            <p className="text-muted text-sm bg-s2 rounded-lg p-2">ارتبط باستراتيجية لتظهر شروطها هنا</p>
          )}
          {['trend', 'pattern', 'entry'].map((phaseKey) => {
            const phase = phases[phaseKey];
            if (!phase) return null;
            const items = phase.items || [];
            const checks = phase.checks || [];
            const noRulesInPhase = phase.fromStrategy && items.length === 0;
            const done = checks.filter(Boolean).length;
            const total = Math.max(items.length, checks.length);
            const pct = total ? done / total : 0;
            const borderColor = phaseKey === 'trend' ? 'teal' : phaseKey === 'pattern' ? 'blue' : 'gold';
            const statusBadge = noRulesInPhase ? '' : pct >= 1 ? '✅ مكتمل' : pct > 0.5 ? '⏳ قيد الإكمال' : '○ لم يبدأ';
            return (
              <section
                key={phaseKey}
                className={`bg-s1 border rounded-xl p-4 border-r-4 ${pct >= 1 && !noRulesInPhase ? `border-r-${borderColor} bg-${borderColor}/5` : 'border-border'}`}
                style={pct >= 1 && !noRulesInPhase ? { borderRightColor: phaseKey === 'trend' ? '#10b981' : phaseKey === 'pattern' ? '#3b82f6' : '#f0b429' } : {}}
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-fg font-medium">{phase.label}</h3>
                  {!noRulesInPhase && <span className="text-muted text-xs">{done}/{total}</span>}
                </div>
                {noRulesInPhase ? (
                  <p className="text-muted text-sm">لا توجد شروط محددة في هذه الاستراتيجية لهذه المرحلة</p>
                ) : (
                  <>
                    {statusBadge && <p className={`text-xs mb-2 ${pct >= 1 ? 'text-teal' : pct > 0.5 ? 'text-gold' : 'text-muted'}`}>{statusBadge}</p>}
                    <ul className="space-y-1">
                      {items.map((label, i) => (
                        <label key={i} className="flex items-center gap-2 cursor-pointer text-sm hover:bg-s2/50 rounded px-1 py-0.5 -mx-1">
                          <span className="w-4 h-4 rounded border border-border flex items-center justify-center text-xs bg-s2">
                            {checks[i] ? '☑' : '☐'}
                          </span>
                          <input type="checkbox" checked={!!checks[i]} onChange={() => togglePhaseCheck(phaseKey, i)} className="sr-only" />
                          <span>{label}</span>
                        </label>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            );
          })}

          {/* Section 3 — خطة الدخول */}
          <section className="bg-s1 border border-border rounded-xl p-4 border-r-4 border-r-gold">
            <h3 className="text-fg font-medium mb-3">خطة الدخول</h3>
            <div className="grid grid-cols-2 gap-2 mb-3">
              <div>
                <label className="text-muted text-xs">Trigger</label>
                <input type="number" step="0.01" value={trigger || ''} onChange={(e) => saveStock({ trigger: parseFloat(e.target.value) || 0 })} className="w-full bg-s2 border border-gold/50 rounded px-2 py-1 text-fg font-mono text-sm" dir="ltr" />
              </div>
              <div>
                <label className="text-muted text-xs">Stop</label>
                <input type="number" step="0.01" value={stop || ''} onChange={(e) => saveStock({ stop: parseFloat(e.target.value) || 0 })} className="w-full bg-s2 border border-red/50 rounded px-2 py-1 text-fg font-mono text-sm" dir="ltr" />
              </div>
            </div>
            <div className="flex gap-2 mb-3 border-b border-border pb-2">
              <button
                type="button"
                onClick={() => saveStock(targetPrice != null && entryPlanMethod === 'rr' ? { entryPlanMethod: 'resistance', resistancePrice: targetPrice } : { entryPlanMethod: 'resistance' })}
                className={`px-3 py-1.5 rounded text-sm ${entryPlanMethod === 'resistance' ? 'bg-gold/20 text-gold border-b-2 border-gold' : 'text-muted border-b-2 border-transparent'}`}
              >
                سعر المقاومة
              </button>
              <button
                type="button"
                onClick={() => saveStock(rr != null && entryPlanMethod === 'resistance' ? { entryPlanMethod: 'rr', rrManual: rr } : { entryPlanMethod: 'rr' })}
                className={`px-3 py-1.5 rounded text-sm ${entryPlanMethod === 'rr' ? 'bg-gold/20 text-gold border-b-2 border-gold' : 'text-muted border-b-2 border-transparent'}`}
              >
                R:R مباشرة
              </button>
            </div>
            {entryPlanMethod === 'resistance' && (
              <div className="mb-3">
                <label className="text-muted text-xs">مقاومة $</label>
                <input type="number" step="0.01" value={resistancePriceNum != null ? resistancePriceNum : ''} onChange={(e) => saveStock({ resistancePrice: parseFloat(e.target.value) || null })} className="w-full bg-s2 border border-border rounded px-2 py-1 text-fg font-mono text-sm" dir="ltr" placeholder="مثال: 215.00" />
                <p className="text-muted text-[0.65rem] mt-0.5">حددها من الشارت — قمة سابقة أو مستوى مقاومة</p>
              </div>
            )}
            {entryPlanMethod === 'rr' && (
              <div className="mb-3">
                <label className="text-muted text-xs">R:R</label>
                <input type="number" step="0.1" min="0.5" value={rrManual != null ? rrManual : ''} onChange={(e) => saveStock({ rrManual: parseFloat(e.target.value) || null })} className="w-full bg-s2 border border-border rounded px-2 py-1 text-fg font-mono text-sm" dir="ltr" placeholder="مثال: 2.5" />
                <p className="text-muted text-[0.65rem] mt-0.5">سعر الهدف يُحسب تلقائياً</p>
              </div>
            )}
            <div className="bg-s2 rounded-lg p-3 mb-2 text-sm space-y-1">
              <p>R:R المبدئي: {rrDisplay != null ? <span className={`font-mono font-medium ${rrClass}`}>{rrDisplay}</span> : <span className="text-muted text-xs">{rrMsg}</span>}{rrDisplay != null && <span className={`text-xs ${rrClass} mr-1`}> {rrMsg}</span>}</p>
              {targetPrice != null && <p>سعر الهدف المرجعي: <span className="font-mono text-gold">${targetPrice.toFixed(2)}</span></p>}
              {distancePct != null && <p>المسافة للهدف: <span className="font-mono">{distancePct}%</span></p>}
              <p className="text-muted text-[0.65rem] mt-1">* الهدف مرجعي فقط — الخروج يعتمد على سلوك السهم</p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm mb-3">
              <p className="text-muted text-xs">الأسهم</p>
              <p className="font-mono text-gold">{shares}</p>
              <p className="text-muted text-xs">قيمة المركز</p>
              <p className="font-mono">${positionValue.toFixed(0)} ({positionPct.toFixed(1)}%)</p>
              <p className="text-muted text-xs">المخاطرة $</p>
              <p className="font-mono">${riskAmount.toFixed(0)} ({riskPct}%)</p>
            </div>
            {linkedStrategy?.exitRules && (
              <div className="mt-3 pt-3 border-t border-border">
                <h4 className="text-muted text-sm mb-2">📋 خطة الخروج — من الاستراتيجية</h4>
                {linkedStrategy.exitRules?.partialExits?.filter((pe) => pe.enabled).length > 0 && (
                  <p className="text-teal text-xs mb-1">🎯 أهداف جزئية: {linkedStrategy.exitRules?.partialExits?.filter((pe) => pe.enabled).map((pe) => `خروج ${pe.pct}% عند +${pe.atR}R`).join(' · ')}</p>
                )}
                {linkedStrategy.exitRules?.behaviorExits?.filter((be) => be.enabled).length > 0 && (
                  <ul className="text-muted text-xs space-y-0.5">
                    {linkedStrategy.exitRules?.behaviorExits?.filter((be) => be.enabled).map((be) => (
                      <li key={be.id}>• {be.text}</li>
                    ))}
                  </ul>
                )}
                <a href="/strategies" className="text-xs text-gold hover:underline mt-1 inline-block">تعديل في الاستراتيجية ↗</a>
              </div>
            )}
            {linkedStrategies.length === 0 && (
              <p className="text-muted text-xs mt-2">ارتبط باستراتيجية لتظهر خطة الخروج تلقائياً. <a href="/strategies" className="text-gold hover:underline">اختر استراتيجية ↗</a></p>
            )}
            <button type="button" onClick={handleExecute} className="w-full py-3 rounded-lg bg-gold text-black font-bold text-sm hover:bg-gold/90">
              ⚡ تنفيذ
            </button>
          </section>

          {/* Section 4 — الإجراءات */}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={moveToReady} className="px-4 py-2 rounded-lg bg-gold/20 text-gold border border-gold/50 text-sm font-medium hover:bg-gold/30">
              ✅ نقل إلى جاهز للدخول
            </button>
            {stock.status === 'ready' && (
              <button type="button" onClick={moveToWatching} className="px-4 py-2 rounded-lg border border-border text-muted text-sm hover:bg-s2">
                📋 رجوع للمراقبة
              </button>
            )}
            <button type="button" onClick={handleDelete} className="px-4 py-2 rounded-lg border border-red/50 text-red text-sm hover:bg-red/10">
              🗑 حذف من القائمة
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation banner — fixed bottom */}
      {showReadyBanner && (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-gold/95 text-black p-4 shadow-lg animate-slide-up flex flex-wrap items-center justify-center gap-4">
          <p className="font-medium text-center">
            🎯 الاتجاه والنموذج مكتملان! هل تريد نقل {stock.ticker} إلى قائمة جاهز للدخول؟
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setShowReadyBanner(false)} className="px-4 py-2 rounded-lg bg-black/10 hover:bg-black/20">
              تجاهل الآن
            </button>
            <button type="button" onClick={moveToReady} className="px-4 py-2 rounded-lg bg-black text-gold font-bold hover:bg-black/90">
              ✅ نقل إلى جاهز للدخول
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
