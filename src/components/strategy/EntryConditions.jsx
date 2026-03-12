import React, { useCallback } from 'react';
import { defaultEntryConditions } from '../../utils/technicalConditionsSchema';
import ConditionRow from './ConditionRow';
import { InlineNumber } from './InlineInput';

const PATTERN_OPTIONS = ['VCP', 'Cup & Handle', 'Pivot Breakout', 'Flat Base', 'High Tight Flag', 'Double Bottom', 'Bull Flag', 'Ascending Triangle', 'مخصص'];

export default function EntryConditions({ data, onChange }) {
  const entry = data || defaultEntryConditions();

  const togglePattern = useCallback(
    (p) => {
      const patterns = entry.patterns || [];
      const next = patterns.includes(p) ? patterns.filter((x) => x !== p) : [...patterns, p];
      onChange({ ...entry, patterns: next });
    },
    [entry, onChange]
  );

  const updateEntryRule = useCallback(
    (id, patch) => {
      const rules = (entry.entryRules || []).map((r) => (r.id === id ? { ...r, ...patch } : r));
      onChange({ ...entry, entryRules: rules });
    },
    [entry, onChange]
  );

  const updateVolume = useCallback(
    (patch) => onChange({ ...entry, volumeAtEntry: { ...entry.volumeAtEntry, ...patch } }),
    [entry, onChange]
  );

  const updateVolumeAboveDays = useCallback(
    (patch) => onChange({ ...entry, volumeAboveDays: { ...entry.volumeAboveDays, ...patch } }),
    [entry, onChange]
  );

  const setFreeText = useCallback((v) => onChange({ ...entry, freeText: v }), [entry, onChange]);

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-muted text-sm mb-2">النموذج السعري المطلوب</label>
        <div className="flex flex-wrap gap-2">
          {PATTERN_OPTIONS.map((p) => {
            const selected = (entry.patterns || []).includes(p);
            return (
              <button
                key={p}
                type="button"
                onClick={() => togglePattern(p)}
                className={`px-3 py-1.5 rounded-lg border text-sm transition-colors ${selected ? 'border-gold bg-gold/20 text-gold' : 'border-border text-muted hover:border-gold/50'}`}
              >
                {p}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="block text-muted text-sm mb-2">قواعد نقطة الدخول</label>
        <div className="space-y-1.5">
          {(entry.entryRules || []).map((rule) => (
            <ConditionRow
              key={rule.id}
              row={{ ...rule, timeframe: 'يومي' }}
              onChange={(patch) => updateEntryRule(rule.id, patch)}
              deletable={false}
              borderColor="#f0b429"
              showTimeframe={false}
            >
              {rule.type === 'pivot_pct' && (
                <>
                  لا تدخل إذا تجاوز السعر الـ Pivot بأكثر من <InlineNumber value={rule.value} onChange={(v) => updateEntryRule(rule.id, { value: v })} />%
                </>
              )}
              {rule.type === 'pullback' && <>الدخول عند أول pullback بعد الاختراق</>}
              {rule.type === 'manual_price' && (
                <>
                  الدخول عند إغلاق فوق <input type="text" value={rule.value ?? ''} onChange={(e) => updateEntryRule(rule.id, { value: e.target.value })} placeholder="___" className="w-20 bg-s3 border border-border rounded px-2 py-0.5 text-sm" dir="ltr" /> (محدد يدوياً)
                </>
              )}
            </ConditionRow>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-muted text-sm mb-2">الحجم عند الدخول</label>
        <div className="space-y-1.5">
          <ConditionRow
            row={{ id: 'vol1', enabled: entry.volumeAtEntry?.enabled !== false, timeframe: 'يومي' }}
            onChange={(patch) => updateVolume(patch)}
            deletable={false}
            borderColor="#f0b429"
            showTimeframe={false}
          >
            حجم يوم الدخول ≥ المتوسط بـ <InlineNumber value={entry.volumeAtEntry?.pct ?? 40} onChange={(v) => updateVolume({ pct: v })} />%
          </ConditionRow>
          <ConditionRow
            row={{ id: 'vol2', enabled: entry.volumeAboveDays?.enabled === true, timeframe: 'يومي' }}
            onChange={(patch) => updateVolumeAboveDays(patch)}
            deletable={false}
            borderColor="#f0b429"
            showTimeframe={false}
          >
            حجم الاختراق أعلى من <InlineNumber value={entry.volumeAboveDays?.days ?? 3} onChange={(v) => updateVolumeAboveDays({ days: v })} min={1} /> أيام الماضية
          </ConditionRow>
        </div>
      </div>

      <div>
        <label className="block text-muted text-sm mb-2">قواعد دخول إضافية</label>
        <textarea
          value={entry.freeText || ''}
          onChange={(e) => setFreeText(e.target.value)}
          placeholder="مثال: تأكد من عدم وجود مقاومة كبيرة فوق نقطة الدخول مباشرة"
          className="w-full min-h-[80px] bg-s2 border border-border rounded-lg p-3 text-sm"
          dir="rtl"
        />
      </div>
    </div>
  );
}
