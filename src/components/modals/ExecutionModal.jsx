import { useState, useMemo } from 'react';
import Modal from '../ui/Modal';
import { calcSlippage } from '../../utils/stockCalcs';
import { calcPosition } from '../../utils/rEngine';

export default function ExecutionModal({ stock, settings, onClose, onConfirm }) {
  const plan = stock?.plan || {};
  const pivot = plan.pivot ?? 0;
  const stop = plan.stop ?? 0;
  const plannedShares = plan.shares ?? 0;
  const portfolioSize = settings?.portfolioSize ?? 0;
  const riskPct = plan.riskPctUsed ?? plan.riskPct ?? settings?.defaultRiskPct ?? 1.5;
  const riskPctDecimal = typeof riskPct === 'number' && riskPct <= 1 ? riskPct : riskPct / 100;
  const maxPositionPct = (settings?.maxPositionPct ?? 25) / 100;

  const [actualEntry, setActualEntry] = useState(pivot ? String(pivot) : '');
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));

  const entryNum = parseFloat(String(actualEntry).replace(/,/g, '')) || 0;
  const slippageResult = useMemo(
    () => (pivot > 0 && entryNum > 0 ? calcSlippage(entryNum, pivot) : null),
    [pivot, entryNum]
  );
  const slippage = slippageResult ? slippageResult.pct / 100 : 0;
  const slippageUSD = slippageResult?.amount ?? entryNum - pivot;

  const recalcPosition = useMemo(
    () =>
      entryNum > 0 && stop > 0 && entryNum > stop && portfolioSize > 0
        ? calcPosition({
            pivot: entryNum,
            stop,
            portfolioSize,
            riskPct: riskPctDecimal,
            maxPositionPct,
          })
        : null,
    [entryNum, stop, portfolioSize, riskPctDecimal, maxPositionPct]
  );
  const recalcShares = recalcPosition?.shares ?? plannedShares;

  const handleConfirmEntry = () => {
    if (!entryNum) return;
    const riskPerShare = entryNum - stop;
    const trade = {
      entryPrice: entryNum,
      entryDate: new Date(entryDate).toISOString(),
      sharesActual: recalcShares,
      slippage: slippageUSD,
      slippagePct: slippageResult?.pct ?? (pivot > 0 ? (slippageUSD / pivot) * 100 : 0),
      slippageUSD,
      originalStop: stop,
      currentStop: stop,
      stopHistory: [],
      partialExits: [],
      remainingShares: recalcShares,
      highWaterMark: entryNum,
      lastKnownPrice: entryNum,
      pyramid: { enabled: false, stages: [] },
      dailyNotes: [],
    };
    const actualRisk = riskPerShare * recalcShares;
    trade.actualRisk = actualRisk;
    trade.actualRiskPct = portfolioSize > 0 ? actualRisk / portfolioSize : 0;
    onConfirm({ ...stock, status: 'open', trade });
    onClose();
  };

  if (!stock) return null;

  return (
    <Modal open={!!stock} onClose={onClose} title="تأكيد الدخول" size="sm">
      <div className="space-y-4" dir="rtl">
        <div className="bg-[#0e1016] rounded-lg p-4 mb-4 text-right">
          <p className="text-xs text-gray-500">الخطة كانت</p>
          <p className="text-lg font-mono font-bold text-[#f0b429]">
            ${pivot.toFixed(2)} دخول | ${stop.toFixed(2)} وقف
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {plannedShares} سهم | ${(plan.positionValue ?? 0).toLocaleString()}
          </p>
        </div>

        <div>
          <label className="block text-muted text-sm mb-1">سعر الدخول الفعلي *</label>
          <input
            type="number"
            step="0.01"
            value={actualEntry}
            onChange={(e) => setActualEntry(e.target.value)}
            placeholder={pivot ? String(pivot) : ''}
            className="w-full bg-s2 border border-border rounded-lg px-3 py-2 font-mono text-xl text-fg"
            dir="ltr"
            autoFocus
          />
          {actualEntry && (
            <div
              className={`mt-2 p-2 rounded text-right text-sm ${
                slippage <= 0 ? 'text-teal-400' : slippage <= 0.01 ? 'text-teal-400' : slippage <= 0.03 ? 'text-yellow-400' : 'text-red-400'
              }`}
            >
              {slippage <= 0
                ? '✅ دخلت بسعر أفضل من الخطة!'
                : slippage <= 0.01
                  ? `✅ انزلاق ممتاز: ${(slippage * 100).toFixed(2)}%`
                  : slippage <= 0.03
                    ? `🟡 انزلاق مقبول: ${(slippage * 100).toFixed(2)}%`
                    : `🔴 دخول متأخر: ${(slippage * 100).toFixed(2)}% — فكر مرتين`}
            </div>
          )}
        </div>

        {actualEntry && (
          <div className="bg-[#0e1016] rounded p-3 text-right">
            <p className="text-xs text-gray-500">الأسهم المعدّلة بالسعر الفعلي</p>
            <p className="text-lg font-mono font-bold text-white">{recalcShares} سهم</p>
          </div>
        )}

        <div>
          <label className="block text-muted text-sm mb-1">تاريخ الدخول</label>
          <input
            type="date"
            value={entryDate}
            onChange={(e) => setEntryDate(e.target.value)}
            className="w-full bg-s2 border border-border rounded-lg px-3 py-2 text-fg"
            dir="ltr"
          />
        </div>

        <button
          type="button"
          onClick={handleConfirmEntry}
          disabled={!actualEntry}
          className="w-full py-3 bg-[#f0b429] text-black font-bold rounded-lg disabled:opacity-50"
        >
          تأكيد الدخول → فتح الصفقة
        </button>
      </div>
    </Modal>
  );
}
