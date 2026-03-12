import { useState, useEffect } from 'react';
import { loadData, saveData, saveUser, loadWatchlist } from '../utils/storage';
import { calcRMultiple } from '../utils/calculations';
import { calcPortfolioRisk, calcProgressiveExposure } from '../utils/stockCalcs';
import { calcPortfolioHeat } from '../utils/rEngine';
import { getConsecutiveLosses, getExposure, getSectorConcentration, getTradePositionValue, defaultSettings } from '../utils/portfolioUtils';
import Modal from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';
import EditTradeModal from '../components/trades/EditTradeModal';
import DeleteTradeModal from '../components/trades/DeleteTradeModal';
import EditHistoryPopover from '../components/trades/EditHistoryPopover';
import { useLiveR } from '../hooks/useLiveR';
import { usePortfolioSnapshot } from '../hooks/usePortfolioSnapshot';
import { useLivePositions } from '../hooks/useLivePositions';

const formatNum = (n) => (n == null || Number.isNaN(n) ? '—' : n);
const formatPct = (n) => (n == null || Number.isNaN(n) ? '—' : `${n.toFixed(1)}%`);
const formatR = (n) => (n == null || Number.isNaN(n) ? '—' : `${n}R`);

function computeKPIs(trades, portfolioSize) {
  const closed = trades.filter((t) => t.status === 'closed');
  const open = trades.filter((t) => t.status === 'open');
  const portfolio = portfolioSize || 1;

  const avgR = closed.length > 0 ? closed.reduce((s, t) => s + (t.rMultiple ?? 0), 0) / closed.length : null;
  const wins = closed.filter((t) => (t.rMultiple ?? 0) > 0).length;
  const winRate = closed.length > 0 ? (wins / closed.length) * 100 : null;

  let profitFactor = null;
  if (closed.length > 0) {
    let grossWins = 0;
    let grossLosses = 0;
    closed.forEach((t) => {
      const shares = t.shares ?? t.sharesActual ?? 0;
      const pnl = (t.closePrice - t.entryPrice) * shares;
      if (pnl > 0) grossWins += pnl;
      else grossLosses += Math.abs(pnl);
    });
    profitFactor = grossLosses > 0 ? grossWins / grossLosses : (grossWins > 0 ? 999 : null);
  }

  const openValue = open.reduce((s, t) => s + (t.entryPrice || 0) * (t.shares ?? t.sharesActual ?? 0), 0);
  const exposure = portfolio > 0 ? (openValue / portfolio) * 100 : null;

  let maxDrawdown = null;
  if (closed.length > 0) {
    const sorted = [...closed].sort((a, b) => new Date(a.closeDate || 0) - new Date(b.closeDate || 0));
    let peak = 0;
    let maxDD = 0;
    let cum = 0;
    sorted.forEach((t) => {
      const shares = t.shares ?? t.sharesActual ?? 0;
      const pnl = (t.closePrice - t.entryPrice) * shares;
      cum += pnl;
      if (cum > peak) peak = cum;
      const dd = peak - cum;
      if (dd > maxDD) maxDD = dd;
    });
    maxDrawdown = peak > 0 ? (maxDD / peak) * 100 : 0;
  }
  return { avgR, winRate, profitFactor, exposure, maxDrawdown };
}

function getRDistribution(trades) {
  const closed = trades.filter((t) => t.status === 'closed');
  const ranges = [
    { range: '≥2R', min: 2, max: Infinity },
    { range: '1R–2R', min: 1, max: 2 },
    { range: '0–1R', min: 0, max: 1 },
    { range: '-1R–0', min: -1, max: 0 },
    { range: '<-1R', min: -Infinity, max: -1 },
  ];
  return ranges.map((r) => {
    const count = closed.filter((t) => t.rMultiple != null && t.rMultiple >= r.min && t.rMultiple < r.max).length;
    const pct = closed.length > 0 ? (count / closed.length) * 100 : 0;
    return { ...r, count, pct };
  });
}

function getMonthlyNetR(trades) {
  const closed = trades.filter((t) => t.status === 'closed' && t.closeDate);
  const byMonth = {};
  closed.forEach((t) => {
    const ym = t.closeDate.slice(0, 7);
    if (!byMonth[ym]) byMonth[ym] = 0;
    byMonth[ym] += t.rMultiple ?? 0;
  });
  const now = new Date();
  const last6 = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    last6.push({ month: ym, netR: byMonth[ym] ?? 0 });
  }
  return last6.reverse();
}

const MONTH_NAMES = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
function formatMonthShort(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTH_NAMES[m - 1].slice(0, 3)} ${String(y).slice(2)}`;
}

const LOSS_REVIEW_CHECKLIST = [
  'هل السوق في اتجاه هابط؟',
  'هل خرجت من الصفقات مبكراً؟',
  'هل التزمت بقواعد الدخول؟',
  'هل حجم المراكز كان مناسباً؟',
];

export default function Dashboard({ user, setUser }) {
  const username = user?.username || '';
  const settings = username ? (loadData(username, 'settings', defaultSettings()) || defaultSettings()) : defaultSettings();
  const portfolioSize = settings.portfolioSize ?? user?.portfolioSize ?? 0;
  const { showToast } = useToast();
  const [watchlist, setWatchlist] = useState([]);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [editTrade, setEditTrade] = useState(null);
  const [deleteTrade, setDeleteTrade] = useState(null);
  const [lossReviewOpen, setLossReviewOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  useEffect(() => {
    if (!username) return;
    setWatchlist(loadWatchlist(username) || []);
  }, [username]);

  const openStocks = watchlist.filter((s) => s.status === 'open');
  const closedStocks = watchlist.filter((s) => s.status === 'closed');
  const openTrades = openStocks.map((s) => ({
    ...(s.trade || {}),
    id: s.id,
    ticker: s.ticker,
    company: s.company,
    status: 'open',
    entryPrice: s.trade?.entryPrice,
    stopLoss: s.trade?.currentStop ?? s.plan?.stop,
    rMultiple: s.trade?.currentR ?? s.trade?.rMultiple,
  }));
  const closedTrades = closedStocks.map((s) => ({
    ...(s.trade || {}),
    id: s.id,
    ticker: s.ticker,
    company: s.company,
    status: 'closed',
    closeDate: s.close?.closeDate ?? s.trade?.closeDate,
    rMultiple: s.close?.finalR ?? s.trade?.finalR ?? s.trade?.rMultiple,
    closePrice: s.close?.closePrice ?? s.trade?.closePrice,
  }));
  const trades = openTrades.concat(closedTrades);

  const { liveData, loading: liveLoading, lastUpdate, refresh: refreshLiveR } = useLiveR(openTrades);
  const { snapshot: portfolioSnapshot, loading: snapshotLoading, refresh: refreshSnapshot, lastUpdated: snapshotLastUpdated } = usePortfolioSnapshot(settings);
  const { positions: livePositions, loading: livePositionsLoading, lastUpdated: livePositionsUpdated, error: livePositionsError, refresh: refreshLivePositions } = useLivePositions(openStocks, settings);

  const kpis = computeKPIs(trades, portfolioSize);
  const rDist = getRDistribution(trades);
  const monthlyBars = getMonthlyNetR(trades);
  const recentTrades = [...trades].sort((a, b) => new Date(b.entryDate || b.closeDate || 0) - new Date(a.entryDate || a.closeDate || 0)).slice(0, 5);

  const consecutiveLosses = getConsecutiveLosses(trades);
  const exposure = portfolioSize > 0 ? getExposure(openTrades, portfolioSize) : 0;
  const cash = portfolioSize > 0 ? Math.max(0, portfolioSize - openTrades.reduce((s, t) => s + getTradePositionValue(t), 0)) : 0;
  const cashPct = portfolioSize > 0 ? (cash / portfolioSize) * 100 : 0;
  const sectorConcentration = getSectorConcentration(openTrades, portfolioSize);
  const portfolioRisk = calcPortfolioRisk(openStocks, portfolioSize);
  const totalRiskPct = portfolioRisk?.totalRiskPct ?? 0;
  const riskBarColor = totalRiskPct <= 3 ? 'var(--teal)' : totalRiskPct <= 6 ? 'var(--gold)' : 'var(--red)';
  const heat = calcPortfolioHeat(openStocks, portfolioSize || 1);
  const heatBarPct = Math.min(100, (heat.heatPct / 0.08) * 100);
  const heatBarColorClass = heat.heatPct <= 0.03 ? 'bg-teal-500' : heat.heatPct <= 0.06 ? 'bg-amber-500' : 'bg-red-500';
  const riskBarLabel = totalRiskPct <= 3 ? 'مخاطرة منخفضة ✓' : totalRiskPct <= 6 ? 'مخاطرة معتدلة' : '⚠️ مخاطرة مرتفعة';
  const progressiveExposure = calcProgressiveExposure(closedStocks);
  const largestPosition = openTrades.length > 0 ? openTrades.reduce((best, t) => {
    const val = getTradePositionValue(t);
    const pct = portfolioSize > 0 ? (val / portfolioSize) * 100 : 0;
    return !best || pct > best.pct ? { ticker: t.ticker, pct } : best;
  }, null) : null;

  const recommendations = [];
  if (totalRiskPct > 6) recommendations.push('⚠️ مخاطرة مرتفعة — لا تفتح مراكز جديدة');
  if (progressiveExposure?.phase === 'hard') recommendations.push(`⚠️ السوق صعب — قلّص الحجم إلى ${progressiveExposure.suggested}%`);
  if (consecutiveLosses >= 3) recommendations.push('🛑 توقف وراجع منهجك — 3 خسائر متتالية');
  else if (consecutiveLosses >= 2) recommendations.push('⚠️ خسارتان متتاليتان — قلّص الأحجام 50%');
  if (exposure > (settings?.maxExposurePct ?? 70)) recommendations.push('التعرض مرتفع — لا تفتح مراكز جديدة حتى تغلق واحدة');
  if (largestPosition && largestPosition.pct > (settings?.maxPositionPct ?? 25)) recommendations.push(`مركز ${largestPosition.ticker} كبير جداً (${largestPosition.pct.toFixed(0)}%) — راقبه`);
  if (progressiveExposure?.phase === 'easy' && totalRiskPct < 4) recommendations.push(`✅ السوق سهل — يمكنك زيادة الحجم إلى ${progressiveExposure.suggested}%`);
  if (kpis.winRate != null && kpis.winRate < 40) recommendations.push('راجع معايير الدخول');
  if (kpis.profitFactor != null && kpis.profitFactor < 1.5) recommendations.push('نسبة الربح/خسارة تحتاج تحسين');

  const saveWatchlist = (next) => {
    setWatchlist(next);
    saveData(username, 'watchlist', next);
  };

  const handleAddTrade = (e) => {
    e.preventDefault();
    const form = e.target;
    const entry = parseFloat(form.entryPrice?.value) || 0;
    const stop = parseFloat(form.stopLoss?.value) || 0;
    const target = parseFloat(form.target?.value) || 0;
    const shares = parseInt(form.shares?.value, 10) || 0;
    if (!entry || !stop || !target || !shares) return;
    const newTrade = {
      id: Date.now(),
      ticker: (form.ticker?.value || '').toUpperCase().trim(),
      company: form.company?.value?.trim() || '',
      setup: form.setup?.value || 'Minervini Core',
      strategy: 'Minervini Core',
      entryPrice: entry,
      stopLoss: stop,
      target,
      shares,
      rRisk: entry - stop,
      positionValue: entry * shares,
      status: 'open',
      entryNote: form.entryNote?.value?.trim() || '',
      execNote: '',
      checks: [],
      dailyNotes: [],
      entryDate: new Date().toISOString(),
      rMultiple: null,
      closePrice: null,
      closeNote: null,
      closeReason: null,
      grade: null,
      closeDate: null,
    };
    const newStock = { id: newTrade.id, ticker: newTrade.ticker, company: newTrade.company, status: 'open', plan: { pivot: newTrade.entryPrice, stop: newTrade.stopLoss, riskPct: 1.5 }, trade: { ...newTrade, currentStop: newTrade.stopLoss, originalStop: newTrade.stopLoss } };
    saveWatchlist([...watchlist, newStock]);
    setAddModalOpen(false);
    showToast('تمت إضافة الصفقة', 'success');
  };

  const handleImportClosed = (e) => {
    e.preventDefault();
    const form = e.target;
    const entry = parseFloat(form.entryPrice?.value) || 0;
    const exit = parseFloat(form.exitPrice?.value) || 0;
    const stop = parseFloat(form.stopLoss?.value) || 0;
    const shares = parseInt(form.shares?.value, 10) || 0;
    const dateStr = form.closeDate?.value || new Date().toISOString().slice(0, 10);
    if (!entry || !exit || !stop || !shares) return;
    const rMult = calcRMultiple(entry, exit, stop);
    const newTrade = {
      id: Date.now(),
      source: 'import',
      ticker: (form.ticker?.value || '').toUpperCase().trim(),
      company: form.company?.value?.trim() || '',
      setup: form.setup?.value || 'Minervini Core',
      strategy: 'Minervini Core',
      entryPrice: entry,
      stopLoss: stop,
      target: entry + (entry - stop) * 2,
      shares,
      status: 'closed',
      closePrice: exit,
      closeDate: dateStr + (dateStr.length === 10 ? 'T12:00:00.000Z' : ''),
      closeNote: form.notes?.value?.trim() || '',
      closeReason: null,
      grade: null,
      rMultiple: rMult,
      entryDate: dateStr + (dateStr.length === 10 ? 'T09:00:00.000Z' : ''),
      dailyNotes: [],
    };
    const newStock = { id: newTrade.id, ticker: newTrade.ticker, company: newTrade.company, status: 'open', plan: { pivot: newTrade.entryPrice, stop: newTrade.stopLoss, riskPct: 1.5 }, trade: { ...newTrade, currentStop: newTrade.stopLoss, originalStop: newTrade.stopLoss } };
    saveWatchlist([...watchlist, newStock]);
    setImportModalOpen(false);
    showToast('تم استيراد الصفقة المغلقة', 'success');
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-bg/95 backdrop-blur border-b border-border px-6 py-4 flex items-center justify-between flex-wrap gap-2">
        <h1 className="font-display text-xl text-fg">لوحة التحكم</h1>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-lg bg-s2 border border-border text-sm font-mono text-teal">NASDAQ +1.2%</span>
          <span className="px-3 py-1.5 rounded-lg bg-s2 border border-border text-sm font-mono text-teal">S&P +0.8%</span>
          <button type="button" onClick={() => setImportModalOpen(true)} className="px-3 py-2 rounded-lg border border-border text-fg hover:bg-s2 text-sm">
            استيراد صفقة
          </button>
          <button type="button" onClick={() => setAddModalOpen(true)} className="px-4 py-2 rounded-lg bg-gold text-black font-bold text-sm hover:bg-gold/90">
            + صفقة جديدة
          </button>
        </div>
      </header>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '4px 20px',
          background: 'var(--s1)',
          borderBottom: '1px solid var(--border)',
          fontSize: '0.65rem',
          color: 'var(--muted)',
        }}
      >
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: liveLoading ? 'var(--gold)' : 'var(--teal)',
            display: 'inline-block',
          }}
        />
        <span>
          {liveLoading ? 'جاري تحديث الأسعار...' : lastUpdate ? `آخر تحديث: ${lastUpdate.toLocaleTimeString('ar')}` : 'لم يتم التحديث بعد'}
        </span>
        <button
          type="button"
          onClick={refreshLiveR}
          disabled={liveLoading}
          style={{
            marginRight: 'auto',
            background: 'var(--s3)',
            border: '1px solid var(--border2)',
            borderRadius: 5,
            padding: '2px 10px',
            color: 'var(--muted2)',
            cursor: liveLoading ? 'not-allowed' : 'pointer',
            fontSize: '0.65rem',
          }}
        >
          🔄 تحديث
        </button>
      </div>

      {openStocks.length > 0 && (
        <div className="px-6 py-4 border-b border-border bg-s1" dir="rtl">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-gold font-medium">المراكز المفتوحة — مباشر 🔴</h3>
            <div className="flex items-center gap-2">
              {livePositionsUpdated && !livePositionsLoading && (
                <span className="text-muted text-xs flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-teal-400" />
                  محدّث: {livePositionsUpdated.toLocaleTimeString('ar')}
                </span>
              )}
              <button type="button" onClick={refreshLivePositions} disabled={livePositionsLoading} className="text-xs text-[#f0b429] hover:underline disabled:opacity-50">🔄 تحديث</button>
            </div>
          </div>
          {livePositionsError === 'backend_offline' && (
            <div className="flex items-center gap-2 px-4 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-right mb-3">
              <span className="text-red-400 text-sm">
                ⚠️ الخادم غير متصل — شغّل:{' '}
                <code className="mx-1 text-xs bg-[#0e1016] px-2 py-0.5 rounded font-mono">uvicorn main:app --reload --port 8000</code>
              </span>
            </div>
          )}
          {livePositionsLoading && !livePositionsError && (
            <div className="flex items-center gap-2 text-gray-400 text-sm mb-3">
              <div className="w-3 h-3 rounded-full bg-[#f0b429] animate-pulse" />
              جاري جلب الأسعار...
            </div>
          )}
          {livePositions.length > 0 ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <div className="bg-s2 rounded-lg p-3">
                  <div className="text-muted text-xs mb-0.5">إجمالي غير محقق</div>
                  <div className={`font-mono font-medium ${livePositions.reduce((s, p) => s + (p.live?.unrealizedPnL ?? 0), 0) >= 0 ? 'text-teal' : 'text-red'}`}>
                    ${livePositions.reduce((s, p) => s + (p.live?.unrealizedPnL ?? 0), 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </div>
                </div>
                <div className="bg-s2 rounded-lg p-3">
                  <div className="text-muted text-xs mb-0.5">أفضل مركز</div>
                  {(() => {
                    const best = livePositions.reduce((a, p) => (p.live && (a == null || (p.live.currentR ?? -999) > (a.live?.currentR ?? -999)) ? p : a), null);
                    return best?.live ? (
                      <div className="font-mono text-teal font-medium">{best.ticker} {(best.live.currentR ?? 0) >= 0 ? '+' : ''}{(best.live.currentR ?? 0).toFixed(1)}R</div>
                    ) : (
                      <div className="font-mono text-muted">—</div>
                    );
                  })()}
                </div>
                <div className="bg-s2 rounded-lg p-3">
                  <div className="text-muted text-xs mb-0.5">أسوأ مركز</div>
                  {(() => {
                    const worst = livePositions.reduce((a, p) => (p.live && (a == null || (p.live.currentR ?? 999) < (a.live?.currentR ?? 999)) ? p : a), null);
                    return worst?.live ? (
                      <div className="font-mono text-red font-medium">{worst.ticker} {(worst.live.currentR ?? 0) >= 0 ? '+' : ''}{(worst.live.currentR ?? 0).toFixed(1)}R</div>
                    ) : (
                      <div className="font-mono text-muted">—</div>
                    );
                  })()}
                </div>
                <div className="bg-s2 rounded-lg p-3">
                  <div className="text-muted text-xs mb-0.5">حرارة المحفظة</div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 bg-s3 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${heat.heatPct <= 0.03 ? 'bg-teal-500' : heat.heatPct <= 0.06 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${Math.min(100, (heat.heatPct / 0.08) * 100)}%` }} />
                    </div>
                    <span className="font-mono text-fg text-sm">{(heat.heatPct * 100).toFixed(1)}%</span>
                  </div>
                  <div className="text-xs text-muted mt-0.5">{heat.heatLabel}</div>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm border border-border rounded-lg overflow-hidden">
                  <thead>
                    <tr className="bg-s2 text-right border-b border-border">
                      <th className="px-4 py-2 text-muted font-medium">الرمز</th>
                      <th className="px-4 py-2 text-muted font-medium">السعر</th>
                      <th className="px-4 py-2 text-muted font-medium">التغير %</th>
                      <th className="px-4 py-2 text-muted font-medium">الربح/الخسارة $</th>
                      <th className="px-4 py-2 text-muted font-medium">R الحالي</th>
                      <th className="px-4 py-2 text-muted font-medium">أهم تلميح</th>
                    </tr>
                  </thead>
                  <tbody>
                    {livePositions.filter((p) => p.live).map((t) => {
                      const r = t.live?.currentR ?? 0;
                      const rowBg = r > 2 ? 'bg-teal-500/5' : r < 0 ? 'bg-red-500/5' : '';
                      const hint = t.live?.hints?.[0];
                      return (
                        <tr key={t.id} className={`border-b border-border/50 hover:bg-s2/50 text-right ${rowBg}`}>
                          <td className="px-4 py-2 font-mono text-gold">{t.ticker}</td>
                          <td className="px-4 py-2 font-mono">${(t.live?.currentPrice ?? 0).toFixed(2)}</td>
                          <td className={`px-4 py-2 font-mono ${(t.live?.changePct ?? 0) >= 0 ? 'text-teal' : 'text-red'}`}>
                            {(t.live?.changePct ?? 0) >= 0 ? '+' : ''}{(t.live?.changePct ?? 0).toFixed(2)}%
                          </td>
                          <td className={`px-4 py-2 font-mono ${(t.live?.unrealizedPnL ?? 0) >= 0 ? 'text-teal' : 'text-red'}`}>
                            ${(t.live?.unrealizedPnL ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 })} {(t.live?.unrealizedPnL ?? 0) >= 0 ? '🟢' : '🔴'}
                          </td>
                          <td className={`px-4 py-2 font-mono font-medium ${r > 2 ? 'text-teal' : r >= 0 ? 'text-gold' : 'text-red'}`}>
                            {r >= 0 ? '+' : ''}{r.toFixed(1)}R
                          </td>
                          <td className="px-4 py-2 text-xs text-muted max-w-[180px] truncate" title={hint ? `${hint.message} — ${hint.action}` : ''}>
                            {hint ? `${hint.icon} ${hint.message}` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </div>
      )}

      {portfolioSnapshot && !snapshotLoading && (
        <div className="px-6 py-4 border-b border-border bg-s1" dir="rtl">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-gold font-medium">لقطة المحفظة</h3>
            <div className="flex items-center gap-2">
              <span className="text-muted text-xs">
                {snapshotLastUpdated ? `محدّث منذ ${Math.round((Date.now() - snapshotLastUpdated.getTime()) / 60000)} دقيقة` : '—'}
              </span>
              <button type="button" onClick={refreshSnapshot} className="text-xs text-muted hover:text-gold">🔄</button>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-3">
            <div className="bg-s2 rounded-lg p-3">
              <div className="text-muted text-xs mb-0.5">قيمة المحفظة</div>
              <div className="font-mono text-teal font-medium">
                ${(portfolioSnapshot.currentPortfolioValue ?? portfolioSize)?.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
            </div>
            <div className="bg-s2 rounded-lg p-3">
              <div className="text-muted text-xs mb-0.5">ربح محقق</div>
              <div className={`font-mono font-medium ${(portfolioSnapshot.closedPnL ?? 0) >= 0 ? 'text-teal' : 'text-red'}`}>
                ${(portfolioSnapshot.closedPnL ?? 0)?.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
            </div>
            <div className="bg-s2 rounded-lg p-3">
              <div className="text-muted text-xs mb-0.5">ربح غير محقق</div>
              <div className={`font-mono font-medium ${(portfolioSnapshot.totalUnrealizedPnL ?? 0) >= 0 ? 'text-teal' : 'text-red'}`}>
                ${(portfolioSnapshot.totalUnrealizedPnL ?? 0)?.toLocaleString(undefined, { maximumFractionDigits: 0 })}{' '}
                ({(portfolioSnapshot.totalUnrealizedPnLPct ?? 0) >= 0 ? '+' : ''}{(portfolioSnapshot.totalUnrealizedPnLPct ?? 0)?.toFixed(2)}%)
              </div>
            </div>
            <div className="bg-s2 rounded-lg p-3">
              <div className="text-muted text-xs mb-0.5">إجمالي العائد</div>
              <div className={`font-mono font-medium ${(portfolioSnapshot.totalReturnPct ?? 0) >= 0 ? 'text-teal' : 'text-red'}`}>
                {(portfolioSnapshot.totalReturnPct ?? 0) >= 0 ? '+' : ''}{(portfolioSnapshot.totalReturnPct ?? 0)?.toFixed(2)}% {(portfolioSnapshot.totalReturnPct ?? 0) >= 0 ? '🟢' : '🔴'}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-s2 rounded-lg p-3">
              <div className="text-muted text-xs mb-0.5">مراكز مفتوحة</div>
              <div className="font-mono text-fg">{portfolioSnapshot.openCount ?? 0}</div>
            </div>
            <div className="bg-s2 rounded-lg p-3">
              <div className="text-muted text-xs mb-0.5">تعرض السوق</div>
              <div className="font-mono text-fg">{(portfolioSnapshot.exposurePct ?? 0)?.toFixed(2)}%</div>
            </div>
            <div className="bg-s2 rounded-lg p-3">
              <div className="text-muted text-xs mb-0.5">خطر المحفظة</div>
              <div className="font-mono text-fg">{(portfolioSnapshot.totalCurrentRiskPct ?? 0)?.toFixed(2)}%</div>
            </div>
            <div className="bg-s2 rounded-lg p-3">
              <div className="text-muted text-xs mb-0.5">نسبة الفوز (آخر 10)</div>
              <div className="font-mono text-fg">{((portfolioSnapshot.last10WinRate ?? 0) * 100)?.toFixed(0)}%</div>
            </div>
          </div>
          <div className="mt-3 p-3 rounded-lg bg-s2 border border-border">
            <p className="text-muted text-xs mb-1.5">🌡️ حرارة المحفظة</p>
            <div className="h-2 bg-s3 rounded-full overflow-hidden mb-1">
              <div className={`h-full rounded-full transition-all ${heatBarColorClass} ${heat.heatPct > 0.08 ? 'animate-pulse' : ''}`} style={{ width: `${heatBarPct}%` }} />
            </div>
            <p className="text-xs font-mono text-fg">{(heat.heatPct * 100).toFixed(1)}% · {heat.openCount} مراكز · {heat.heatLabel}</p>
          </div>
          {portfolioSnapshot.openWithLive?.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm border border-border rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-s2 text-right border-b border-border">
                    <th className="px-4 py-2 text-muted font-medium">الرمز</th>
                    <th className="px-4 py-2 text-muted font-medium">الأسهم</th>
                    <th className="px-4 py-2 text-muted font-medium">سعر الدخول</th>
                    <th className="px-4 py-2 text-muted font-medium">السعر الآن</th>
                    <th className="px-4 py-2 text-muted font-medium">R الحالي</th>
                    <th className="px-4 py-2 text-muted font-medium">ربح/خسارة $</th>
                    <th className="px-4 py-2 text-muted font-medium">تغير %</th>
                  </tr>
                </thead>
                <tbody>
                  {portfolioSnapshot.openWithLive.map((t) => {
                    const live = t.live ?? {};
                    const r = live.currentR ?? 0;
                    const rClass = r > 2 ? 'text-teal' : r >= 0 ? 'text-gold' : 'text-red';
                    return (
                      <tr key={t.id} className="border-b border-border/50 hover:bg-s2/50 text-right">
                        <td className="px-4 py-2 font-mono text-gold">{t.ticker}</td>
                        <td className="px-4 py-2 font-mono">{t.trade?.sharesActual ?? t.trade?.shares ?? '—'}</td>
                        <td className="px-4 py-2 font-mono">${(t.trade?.entryPrice ?? 0)?.toFixed(2)}</td>
                        <td className="px-4 py-2 font-mono">${(live.currentPrice ?? 0)?.toFixed(2)}</td>
                        <td className={`px-4 py-2 font-mono font-medium ${rClass}`}>
                          {r != null ? `${r > 0 ? '+' : ''}${r?.toFixed(1)}R` : '—'}
                        </td>
                        <td className={`px-4 py-2 font-mono ${(live.unrealizedPnL ?? 0) >= 0 ? 'text-teal' : 'text-red'}`}>
                          ${(live.unrealizedPnL ?? 0)?.toFixed(0)} {(live.unrealizedPnL ?? 0) >= 0 ? '🟢' : '🔴'}
                        </td>
                        <td className={`px-4 py-2 font-mono ${(live.unrealizedPnLPct ?? 0) >= 0 ? 'text-teal' : 'text-red'}`}>
                          {(live.unrealizedPnLPct ?? 0) >= 0 ? '+' : ''}{(live.unrealizedPnLPct ?? 0)?.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {consecutiveLosses >= 2 && (
        <div
          className={`flex items-center justify-between px-6 py-2 text-sm ${consecutiveLosses >= 3 ? 'bg-red/20 text-red border-b border-red/30' : 'bg-amber-500/20 text-amber-600 border-b border-amber-500/30'}`}
          style={{ direction: 'rtl' }}
        >
          <span>
            {consecutiveLosses >= 3 ? '🔴' : '🟡'}
            {consecutiveLosses >= 3 ? ` ${consecutiveLosses} خسائر متتالية — توقف وراجع` : ` 2 خسائر متتالية — قلّص حجم مراكزك 50%`}
          </span>
          {consecutiveLosses >= 3 && (
            <button type="button" onClick={() => setLossReviewOpen(true)} className="px-3 py-1 rounded border border-current text-xs font-medium">
              فتح قائمة المراجعة
            </button>
          )}
        </div>
      )}
      {consecutiveLosses < 2 && (
        <div className="flex items-center px-6 py-1.5 bg-teal/10 text-teal text-sm border-b border-teal/20" style={{ direction: 'rtl' }}>
          🟢 {consecutiveLosses} خسائر متتالية — استمر
        </div>
      )}

      <div className="p-6 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          <div className="bg-s1 border border-border rounded-xl p-4">
            <div className="text-muted text-sm mb-1">متوسط R-Multiple</div>
            <div className="font-display text-xl text-gold font-mono">{formatR(kpis.avgR)}</div>
          </div>
          <div className="bg-s1 border border-border rounded-xl p-4">
            <div className="text-muted text-sm mb-1">نسبة الفوز</div>
            <div className="font-display text-xl text-gold font-mono">{formatPct(kpis.winRate)}</div>
          </div>
          <div className="bg-s1 border border-border rounded-xl p-4">
            <div className="text-muted text-sm mb-1">معامل الربح</div>
            <div className="font-display text-xl text-gold font-mono">{formatNum(kpis.profitFactor != null ? kpis.profitFactor.toFixed(2) : null)}</div>
          </div>
          <div className="bg-s1 border border-border rounded-xl p-4">
            <div className="text-muted text-sm mb-1">نسبة التعرض %</div>
            <div className="font-display text-xl text-gold font-mono">{formatPct(kpis.exposure)}</div>
          </div>
          <div className="bg-s1 border border-border rounded-xl p-4">
            <div className="text-muted text-sm mb-1">أقصى انخفاض</div>
            <div className="font-display text-xl text-gold font-mono">{kpis.maxDrawdown != null ? `-${kpis.maxDrawdown.toFixed(1)}%` : '—'}</div>
          </div>
            </div>
          </div>

          <div className="bg-s1 border border-border rounded-xl p-4">
            <h3 className="text-gold font-medium mb-3">صحة المحفظة <span className="text-teal text-sm">مينيرفيني ✓</span></h3>
            <div className="grid grid-cols-2 gap-2 text-sm mb-3">
              <div><span className="text-muted">التعرض</span></div>
              <div className="flex items-center gap-1">
                <div className="flex-1 h-2 bg-s2 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, exposure)}%`,
                      background: exposure > 100 ? 'var(--red)' : exposure > 70 ? '#f97316' : exposure > 30 ? 'var(--gold)' : 'var(--teal)',
                    }}
                  />
                </div>
                <span className="font-mono w-10">{exposure.toFixed(0)}%</span>
              </div>
              <div><span className="text-muted">أكبر مركز</span></div>
              <div className="font-mono text-teal">{largestPosition ? `${largestPosition.ticker} ${largestPosition.pct.toFixed(0)}% ${largestPosition.pct <= 20 ? '✓' : '⚠️'}` : '—'}</div>
              <div><span className="text-muted">خسائر متتال</span></div>
              <div className="font-mono">{consecutiveLosses === 0 ? '0 🟢' : consecutiveLosses === 1 ? '1 🟢' : consecutiveLosses === 2 ? '2 🟡' : `${consecutiveLosses} 🔴`}</div>
              <div><span className="text-muted">نسبة R:R</span></div>
              <div className="font-mono text-teal">{kpis.avgR != null ? `${kpis.avgR.toFixed(1)}:1 ✓` : '—'}</div>
              <div><span className="text-muted">Win Rate</span></div>
              <div className="font-mono text-teal">{kpis.winRate != null ? `${kpis.winRate.toFixed(0)}% ✓` : '—'}</div>
              <div><span className="text-muted">Profit Factor</span></div>
              <div className="font-mono text-teal">{formatNum(kpis.profitFactor)}</div>
            </div>
            {openTrades.length > 0 && portfolioRisk && (
              <div className="rounded-lg p-3 bg-s2 border border-border mb-3">
                <h4 className="text-muted text-xs font-medium mb-2">المخاطرة الكلية</h4>
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex-1 h-2 bg-s3 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, totalRiskPct)}%`, background: riskBarColor }} />
                  </div>
                  <span className="font-mono text-sm w-12">{totalRiskPct.toFixed(1)}%</span>
                </div>
                <p className={`text-xs mb-2 ${totalRiskPct <= 3 ? 'text-teal' : totalRiskPct <= 6 ? 'text-gold' : 'text-red'}`}>{riskBarLabel}</p>
                <div className="space-y-1 text-xs mb-2">
                  {portfolioRisk.trades.map(({ ticker: tick, riskPct: rPct, isProtected }) => (
                    <div key={tick} className="flex items-center justify-between gap-2">
                      <span className="font-mono text-gold">{tick}</span>
                      <span className="font-mono">{(rPct ?? 0).toFixed(1)}%</span>
                      <div className="flex-1 h-1.5 bg-s3 rounded-full overflow-hidden max-w-[80px]">
                        <div className="h-full rounded-full bg-current" style={{ width: `${Math.min(100, ((rPct ?? 0) / 6) * 100)}%` }} />
                      </div>
                      {isProtected && <span className="text-gold text-[0.65rem]">🔒 محمية</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {progressiveExposure && (
              <div className="rounded-lg p-3 bg-s2 border border-border mb-3">
                <h4 className="text-muted text-xs font-medium mb-1">Progressive Exposure (آخر 10 صفقات)</h4>
                <p className="text-xs text-fg">Win Rate: <span className="font-mono text-gold">{progressiveExposure.winRate}%</span> → حجم مقترح: <span className="font-mono text-teal">{progressiveExposure.suggested}%</span>{' '}
                  {progressiveExposure.phase === 'easy' && '🟢 سوق سهل'}
                  {progressiveExposure.phase === 'normal' && '🟡 طبيعي'}
                  {progressiveExposure.phase === 'hard' && '🔴 سوق صعب'}
                </p>
              </div>
            )}
            {recommendations.length > 0 ? (
              <div className="rounded-lg p-2 bg-gold/10 border border-gold/30 text-sm text-amber-200">
                💡 توصية: {recommendations[0]}
              </div>
            ) : (
              <div className="rounded-lg p-2 bg-teal/10 border border-teal/30 text-sm text-teal">💡 المحفظة ضمن معايير مينيرفيني</div>
            )}
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => setSettingsModalOpen(true)} className="text-xs text-muted hover:text-gold">تعديل حجم المحفظة والإعدادات</button>
            </div>
          </div>
        </div>

        <div className="bg-s2 rounded-xl p-4 border border-border">
          <h4 className="text-muted text-sm mb-2">مقياس التعرض للسوق</h4>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="text-muted">النقد المتاح:</span>
            <span className="font-mono text-teal">${cash.toLocaleString(undefined, { maximumFractionDigits: 0 })} ({cashPct.toFixed(0)}%)</span>
            <span className="text-muted">التعرض الحالي:</span>
            <span className="font-mono font-medium">{exposure.toFixed(0)}%</span>
          </div>
          <div className="mt-2 h-3 bg-s3 rounded-full overflow-hidden flex">
            <div className="h-full transition-all" style={{ width: `${Math.min(100, exposure)}%`, background: exposure > 100 ? 'var(--red)' : exposure > 70 ? '#f97316' : exposure > 30 ? 'var(--gold)' : 'var(--teal)' }} />
          </div>
          <p className="text-muted text-xs mt-1">{exposure <= 30 ? 'آمن' : exposure <= 70 ? 'معتدل' : exposure <= 100 ? 'مرتفع' : 'خطر — رافعة مالية؟'}</p>
          {sectorConcentration.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {sectorConcentration.map(({ sector, pct }) => (
                <span key={sector} className={`text-xs px-2 py-0.5 rounded ${pct > 40 ? 'bg-red/20 text-red' : 'bg-s3 text-muted'}`}>
                  {sector}: {pct.toFixed(0)}% {pct > 40 ? '⚠️' : ''}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-s1 border border-border rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border">
              <h2 className="font-display text-gold text-lg">آخر الصفقات</h2>
            </div>
            <div className="overflow-x-auto">
              {recentTrades.length === 0 ? (
                <div className="p-6 text-muted text-center">لا توجد صفقات. أضف أو استورد صفقة من الأعلى.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-muted text-right border-b border-border">
                      <th className="px-4 py-2 font-medium">الرمز</th>
                      <th className="px-4 py-2 font-medium">Setup</th>
                      <th className="px-4 py-2 font-medium">دخول</th>
                      <th className="px-4 py-2 font-medium">R</th>
                      <th className="px-4 py-2 font-medium">استراتيجية</th>
                      <th className="px-4 py-2 font-medium">درجة</th>
                      <th className="px-4 py-2 font-medium w-6"></th>
                      <th className="px-4 py-2 font-medium">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentTrades.map((t) => (
                      <tr key={t.id} className="border-b border-border/50 hover:bg-s2/50 text-right">
                        <td className="px-4 py-2 font-mono text-gold">{t.ticker}</td>
                        <td className="px-4 py-2">{t.setup ?? '—'}</td>
                        <td className="px-4 py-2">{t.entryPrice}</td>
                        <td className="px-4 py-2">
                          {t.status === 'closed' && t.rMultiple != null ? (
                            <span className={t.rMultiple < 0 ? 'text-red' : 'text-teal'}>{t.rMultiple}R</span>
                          ) : t.status === 'open' && liveData[t.ticker] ? (
                            <span
                              style={{
                                fontFamily: 'IBM Plex Mono, monospace',
                                fontWeight: 700,
                                fontSize: '0.9rem',
                                color: !liveData[t.ticker]
                                  ? 'var(--muted2)'
                                  : liveData[t.ticker].r_multiple > 0
                                    ? 'var(--teal)'
                                    : liveData[t.ticker].r_multiple < 0
                                      ? 'var(--red)'
                                      : 'var(--muted2)',
                              }}
                            >
                              {liveData[t.ticker]
                                ? `${liveData[t.ticker].r_multiple != null ? (liveData[t.ticker].r_multiple > 0 ? '+' : '') + liveData[t.ticker].r_multiple + 'R' : '—'}`
                                : '—'}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-2 text-muted">{t.strategy ?? '—'}</td>
                        <td className="px-4 py-2">{t.grade ?? '—'}</td>
                        <td className="px-4 py-2">
                          <span className={`inline-block w-2 h-2 rounded-full ${t.status === 'open' ? 'bg-teal' : 'bg-muted'}`} title={t.status === 'open' ? 'مفتوحة' : 'مغلقة'} />
                        </td>
                        <td className="px-4 py-2">
                          <EditHistoryPopover editHistory={t.editHistory} />
                          <button type="button" onClick={() => setEditTrade(t)} className="mr-1 px-2 py-0.5 rounded border border-border text-xs hover:bg-s2">✏️</button>
                          <button type="button" onClick={() => setDeleteTrade(t)} className="px-2 py-0.5 rounded border border-red/50 text-red text-xs hover:bg-red/10">🗑</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className="bg-s1 border border-border rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border">
              <h2 className="font-display text-gold text-lg">توزيع R-Multiple</h2>
            </div>
            <div className="p-5 space-y-4">
              {rDist.map((row) => (
                <div key={row.range} className="flex items-center gap-4">
                  <div className="w-20 font-mono text-sm text-muted shrink-0">{row.range}</div>
                  <div className="flex-1 h-6 bg-s2 rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-gold/80 transition-all" style={{ width: `${row.pct}%` }} />
                  </div>
                  <div className="w-8 font-mono text-sm text-gold text-left">{row.count}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-s1 border border-border rounded-xl p-4">
            <h3 className="text-gold font-medium mb-3">أداء شهري (صافي R)</h3>
            {monthlyBars.length === 0 ? (
              <p className="text-muted text-sm">لا توجد صفقات مغلقة</p>
            ) : (
              <div className="flex items-end gap-2 h-24">
                {monthlyBars.map((m) => (
                  <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                    <div
                      className={`w-full rounded-t min-h-[4px] transition-all ${m.netR >= 0 ? 'bg-teal' : 'bg-red'}`}
                      style={{ height: `${Math.min(80, Math.abs(m.netR) * 15 + 10)}px` }}
                    />
                    <span className="text-muted text-xs">{formatMonthShort(m.month)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-s1 border border-border rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border">
              <h3 className="font-display text-gold text-lg">صفقات مفتوحة</h3>
            </div>
            {openTrades.length === 0 ? (
              <div className="p-6 text-muted text-center">لا توجد صفقات مفتوحة</div>
            ) : (
              <div className="p-4 space-y-2">
                {openTrades.map((t) => {
                  const live = liveData[t.ticker];
                  return (
                    <div key={t.id} className="flex justify-between items-center py-2 border-b border-border/50 last:border-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-gold">{t.ticker}</span>
                        <EditHistoryPopover editHistory={t.editHistory} />
                      </div>
                      <span className="text-muted text-sm">دخول {t.entryPrice}</span>
                      <span
                        style={{
                          fontFamily: 'IBM Plex Mono, monospace',
                          fontWeight: 700,
                          fontSize: '0.9rem',
                          color: !live ? 'var(--muted2)' : live.r_multiple > 0 ? 'var(--teal)' : live.r_multiple < 0 ? 'var(--red)' : 'var(--muted2)',
                        }}
                      >
                        {live ? `${live.r_multiple != null ? (live.r_multiple > 0 ? '+' : '') + live.r_multiple + 'R' : '—'}` : '—'}
                      </span>
                      {live?.current != null && (
                        <span
                          style={{
                            fontFamily: 'IBM Plex Mono, monospace',
                            fontSize: '0.75rem',
                            color: 'var(--muted2)',
                          }}
                        >
                          ${live.current}
                        </span>
                      )}
                      <div className="flex gap-1">
                        <button type="button" onClick={() => setEditTrade(t)} className="px-2 py-0.5 rounded border border-border text-xs hover:bg-s2">✏️</button>
                        <button type="button" onClick={() => setDeleteTrade(t)} className="px-2 py-0.5 rounded border border-red/50 text-red text-xs hover:bg-red/10">🗑</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal open={addModalOpen} onClose={() => setAddModalOpen(false)} title="صفقة جديدة">
        <form onSubmit={handleAddTrade} className="space-y-4">
          <div>
            <label className="block text-muted text-sm mb-1">الرمز</label>
            <input name="ticker" required className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" placeholder="AAPL" dir="ltr" />
          </div>
          <div>
            <label className="block text-muted text-sm mb-1">الشركة</label>
            <input name="company" className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" placeholder="اسم الشركة" dir="rtl" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-muted text-sm mb-1">سعر الدخول</label>
              <input name="entryPrice" type="number" step="0.01" required className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" dir="ltr" />
            </div>
            <div>
              <label className="block text-muted text-sm mb-1">وقف الخسارة</label>
              <input name="stopLoss" type="number" step="0.01" required className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" dir="ltr" />
            </div>
            <div>
              <label className="block text-muted text-sm mb-1">الهدف</label>
              <input name="target" type="number" step="0.01" required className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" dir="ltr" />
            </div>
          </div>
          <div>
            <label className="block text-muted text-sm mb-1">عدد الأسهم</label>
            <input name="shares" type="number" min="1" required className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" dir="ltr" />
          </div>
          <div>
            <label className="block text-muted text-sm mb-1">Setup</label>
            <input name="setup" defaultValue="Minervini Core" className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" dir="ltr" />
          </div>
          <div>
            <label className="block text-muted text-sm mb-1">ملاحظة الدخول</label>
            <textarea name="entryNote" rows={2} className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" placeholder="ملاحظات" dir="rtl" />
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setAddModalOpen(false)} className="px-4 py-2 rounded-lg border border-border text-fg hover:bg-s2">إلغاء</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-gold text-black font-bold">إضافة الصفقة</button>
          </div>
        </form>
      </Modal>

      <Modal open={importModalOpen} onClose={() => setImportModalOpen(false)} title="استيراد صفقة مغلقة">
        <form onSubmit={handleImportClosed} className="space-y-4">
          <div>
            <label className="block text-muted text-sm mb-1">الرمز</label>
            <input name="ticker" required className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" placeholder="AAPL" dir="ltr" />
          </div>
          <div>
            <label className="block text-muted text-sm mb-1">الشركة</label>
            <input name="company" className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" placeholder="اسم الشركة" dir="rtl" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-muted text-sm mb-1">سعر الدخول</label>
              <input name="entryPrice" type="number" step="0.01" required className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" dir="ltr" />
            </div>
            <div>
              <label className="block text-muted text-sm mb-1">سعر الخروج</label>
              <input name="exitPrice" type="number" step="0.01" required className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" dir="ltr" />
            </div>
            <div>
              <label className="block text-muted text-sm mb-1">وقف الخسارة</label>
              <input name="stopLoss" type="number" step="0.01" required className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" dir="ltr" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-muted text-sm mb-1">عدد الأسهم</label>
              <input name="shares" type="number" min="1" required className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" dir="ltr" />
            </div>
            <div>
              <label className="block text-muted text-sm mb-1">تاريخ الإغلاق</label>
              <input name="closeDate" type="date" className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" dir="ltr" />
            </div>
          </div>
          <div>
            <label className="block text-muted text-sm mb-1">Setup</label>
            <input name="setup" defaultValue="Minervini Core" className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" dir="ltr" />
          </div>
          <div>
            <label className="block text-muted text-sm mb-1">ملاحظات</label>
            <textarea name="notes" rows={2} className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg" placeholder="ملاحظات الصفقة" dir="rtl" />
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setImportModalOpen(false)} className="px-4 py-2 rounded-lg border border-border text-fg hover:bg-s2">إلغاء</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-gold text-black font-bold">استيراد</button>
          </div>
        </form>
      </Modal>

      {editTrade && (
        <EditTradeModal
          trade={editTrade}
          username={username}
          onClose={() => setEditTrade(null)}
          onSave={(updated) => {
            const next = watchlist.map((s) => (s.id === editTrade.id ? { ...s, trade: { ...(s.trade || {}), ...updated } } : s));
            saveWatchlist(next);
            setEditTrade(null);
            showToast('✅ تم تعديل الصفقة — تم حفظ سجل التعديل');
          }}
        />
      )}
      {deleteTrade && (
        <DeleteTradeModal
          trade={deleteTrade}
          onClose={() => setDeleteTrade(null)}
          onConfirm={(reason) => {
            const deleted = { ...deleteTrade, deletedAt: new Date().toISOString(), deleteReason: reason };
            const deletedList = loadData(username, 'deleted_trades', []);
            saveData(username, 'deleted_trades', [...deletedList, deleted]);
            saveWatchlist(watchlist.filter((s) => s.id !== deleteTrade.id));
            setDeleteTrade(null);
            showToast('🗑 تم حذف الصفقة — يمكن مراجعتها في سجل المحذوفات');
          }}
        />
      )}

      <Modal open={lossReviewOpen} onClose={() => setLossReviewOpen(false)} title="مراجعة بعد خسائر متتالية" size="md">
        <p className="text-muted text-sm mb-4">راجع النقاط التالية قبل العودة للتداول:</p>
        <ul className="space-y-2">
          {LOSS_REVIEW_CHECKLIST.map((item, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="text-gold">□</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-end">
          <button type="button" onClick={() => setLossReviewOpen(false)} className="px-4 py-2 rounded-lg bg-gold text-black font-bold text-sm">تمت المراجعة</button>
        </div>
      </Modal>

      <Modal open={settingsModalOpen} onClose={() => setSettingsModalOpen(false)} title="حجم المحفظة والإعدادات" size="sm">
        <SettingsForm
          user={user}
          settings={settings}
          onSaveUser={(updates) => {
            const next = { ...user, ...updates };
            setUser(next);
            saveUser(username, next);
            setSettingsModalOpen(false);
            showToast('تم حفظ إعدادات المحفظة');
          }}
          onSaveSettings={(next) => {
            saveData(username, 'settings', { ...defaultSettings(), ...next });
            setSettingsModalOpen(false);
            showToast('تم حفظ الإعدادات');
          }}
        />
      </Modal>
    </div>
  );
}

function SettingsForm({ user, settings, onSaveUser, onSaveSettings }) {
  const currentPortfolio = settings?.portfolioSize ?? user?.portfolioSize ?? 0;
  const [portfolioSize, setPortfolioSize] = useState(String(currentPortfolio || ''));
  const [quickUpdateValue, setQuickUpdateValue] = useState('');
  const [defaultRiskPct, setDefaultRiskPct] = useState(String(settings?.defaultRiskPct ?? 1.5));
  const [maxPositionPct, setMaxPositionPct] = useState(String(settings?.maxPositionPct ?? 20));
  const [maxExposurePct, setMaxExposurePct] = useState(String(settings?.maxExposurePct ?? 70));

  const handleSubmit = (e) => {
    e.preventDefault();
    const size = parseFloat(String(portfolioSize).replace(/,/g, ''));
    if (!isNaN(size) && size > 0) {
      onSaveUser({ portfolioSize: size });
      onSaveSettings({
        ...settings,
        defaultRiskPct: parseFloat(defaultRiskPct) || 1.5,
        maxPositionPct: parseFloat(maxPositionPct) || 20,
        maxExposurePct: parseFloat(maxExposurePct) || 70,
        minRR: settings?.minRR ?? 3,
        portfolioSize: size,
        updatedAt: new Date().toISOString(),
      });
    } else {
      onSaveSettings({
        ...settings,
        defaultRiskPct: parseFloat(defaultRiskPct) || 1.5,
        maxPositionPct: parseFloat(maxPositionPct) || 20,
        maxExposurePct: parseFloat(maxExposurePct) || 70,
        minRR: settings?.minRR ?? 3,
      });
    }
  };

  const handleQuickUpdate = () => {
    const num = parseFloat(String(quickUpdateValue).replace(/,/g, ''));
    if (!isNaN(num) && num > 0) {
      setPortfolioSize(String(num));
      onSaveUser({ portfolioSize: num });
      onSaveSettings({ ...settings, portfolioSize: num, updatedAt: new Date().toISOString() });
      setQuickUpdateValue('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-lg p-3 bg-s2 border border-border">
        <h4 className="text-muted text-xs font-medium mb-2">تحديث حجم المحفظة بعد الصفقات</h4>
        <p className="text-muted text-xs mb-2">الحالي: <span className="font-mono text-gold">${Number(currentPortfolio).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span></p>
        <div className="flex gap-2 flex-wrap">
          <input
            type="text"
            inputMode="decimal"
            value={quickUpdateValue}
            onChange={(e) => setQuickUpdateValue(e.target.value)}
            placeholder="قيمة جديدة"
            className="flex-1 min-w-[100px] bg-s3 border border-border rounded-lg px-3 py-2 font-mono text-sm"
            dir="ltr"
          />
          <button type="button" onClick={handleQuickUpdate} className="px-3 py-2 rounded-lg bg-gold/20 text-gold text-sm font-medium hover:bg-gold/30">
            تحديث
          </button>
        </div>
        <p className="text-muted text-xs mt-2">حدّث هذا الرقم بعد كل فترة أو عند إضافة/سحب رأس مال</p>
      </div>
      <div>
        <label className="block text-muted text-sm mb-1">حجم المحفظة $</label>
        <input type="text" inputMode="decimal" value={portfolioSize} onChange={(e) => setPortfolioSize(e.target.value)} className="w-full bg-s2 border border-border rounded-lg px-3 py-2 font-mono" dir="ltr" placeholder="50000" />
      </div>
      <div>
        <label className="block text-muted text-sm mb-1">المخاطرة الافتراضية %</label>
        <input type="number" step="0.1" min="0.5" max="5" value={defaultRiskPct} onChange={(e) => setDefaultRiskPct(e.target.value)} className="w-full bg-s2 border border-border rounded-lg px-3 py-2 font-mono" dir="ltr" />
      </div>
      <div>
        <label className="block text-muted text-sm mb-1">أقصى حجم مركز %</label>
        <input type="number" step="1" min="5" max="50" value={maxPositionPct} onChange={(e) => setMaxPositionPct(e.target.value)} className="w-full bg-s2 border border-border rounded-lg px-3 py-2 font-mono" dir="ltr" />
      </div>
      <div>
        <label className="block text-muted text-sm mb-1">أقصى تعرض %</label>
        <input type="number" step="5" min="20" max="100" value={maxExposurePct} onChange={(e) => setMaxExposurePct(e.target.value)} className="w-full bg-s2 border border-border rounded-lg px-3 py-2 font-mono" dir="ltr" />
      </div>
      <div className="flex gap-2 justify-end">
        <button type="submit" className="px-4 py-2 rounded-lg bg-gold text-black font-bold">حفظ</button>
      </div>
    </form>
  );
}
