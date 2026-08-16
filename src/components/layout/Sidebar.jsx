import { useState, useMemo } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { getCurrentUser, loadUser, loadData, saveData, saveUser, loadWatchlist } from '../../utils/storage';
import { defaultSettings } from '../../utils/portfolioUtils';
import { calcPortfolioHeat } from '../../utils/rEngine';

function NavGlyph({ name }) {
  const common = {
    width: 16,
    height: 16,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    'aria-hidden': true,
  };
  if (name === 'dashboard') {
    return (
      <svg {...common}>
        <rect x="1.5" y="1.5" width="5.5" height="5.5" />
        <rect x="9" y="1.5" width="5.5" height="5.5" />
        <rect x="1.5" y="9" width="5.5" height="5.5" />
        <rect x="9" y="9" width="5.5" height="5.5" />
      </svg>
    );
  }
  if (name === 'watchlist') {
    return (
      <svg {...common}>
        <path d="M2 3.5h12M2 8h12M2 12.5h8" />
      </svg>
    );
  }
  if (name === 'strategies') {
    return (
      <svg {...common}>
        <path d="M8 1.5 14.5 8 8 14.5 1.5 8 8 1.5Z" />
      </svg>
    );
  }
  if (name === 'stats') {
    return (
      <svg {...common}>
        <path d="M3 13V8M8 13V3M13 13V6" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M8 2.5 9.6 6.2 13.5 6.6 10.6 9.3 11.4 13.2 8 11.2 4.6 13.2 5.4 9.3 2.5 6.6 6.4 6.2 8 2.5Z" />
    </svg>
  );
}

const navSections = [
  {
    label: 'رئيسي',
    items: [
      { to: '/dashboard', label: 'لوحة التحكم', icon: 'dashboard' },
      { to: '/watchlist', label: 'قائمة المراقبة', icon: 'watchlist' },
    ],
  },
  {
    label: 'الأدوات',
    items: [
      { to: '/strategies', label: 'الاستراتيجيات', icon: 'strategies' },
      { to: '/stats', label: 'الإحصائيات', icon: 'stats' },
      { to: '/sepa', label: 'SEPA', icon: 'sepa' },
    ],
  },
];

export default function Sidebar({ user, setUser, logout }) {
  const navigate = useNavigate();
  const username = getCurrentUser();
  const userFromStorage = username ? loadUser(username) : null;
  const displayUser = userFromStorage || user;
  const settings = username ? (loadData(username, 'settings', defaultSettings()) || defaultSettings()) : defaultSettings();
  const portfolioSize = settings.portfolioSize ?? displayUser?.portfolioSize ?? 0;
  const [editingPortfolio, setEditingPortfolio] = useState(false);
  const [portfolioInput, setPortfolioInput] = useState(String(portfolioSize || ''));

  const watchlist = useMemo(() => (username ? loadWatchlist(username) : []), [username]);
  const openStocks = useMemo(() => watchlist.filter((s) => s.status === 'open'), [watchlist]);
  const heat = useMemo(
    () => calcPortfolioHeat(openStocks, portfolioSize || 1),
    [openStocks, portfolioSize]
  );
  const heatBarPct = Math.min(100, (heat.heatPct / 0.08) * 100);
  const heatBarColor =
    heat.heatPct <= 0.03 ? 'bg-teal' : heat.heatPct <= 0.06 ? 'bg-warning' : 'bg-red';

  const formatCurrency = (n) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 }).format(n);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const savePortfolioSize = (value) => {
    const num = parseFloat(String(value).replace(/,/g, ''));
    if (username && !isNaN(num) && num > 0) {
      const next = { ...defaultSettings(), ...settings, portfolioSize: num, updatedAt: new Date().toISOString() };
      saveData(username, 'settings', next);
      if (setUser) setUser({ ...(displayUser || user), portfolioSize: num });
      saveUser(username, { ...(displayUser || user), portfolioSize: num });
    }
    setEditingPortfolio(false);
    setPortfolioInput(String(portfolioSize || ''));
  };

  const handlePortfolioBlur = () => {
    savePortfolioSize(portfolioInput);
  };

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex fixed right-0 top-0 h-screen w-[220px] bg-s2 border-l border-border flex-col z-[30]">
        <div className="h-12 px-5 border-b border-border flex flex-col justify-center">
          <div className="text-sm text-fg">
            {displayUser ? displayUser.username : 'Minervini Journal'}
          </div>
          <div className="text-muted-subtle text-xs mt-0.5">
            دفتر التداول
          </div>
        </div>
        <nav className="flex-1 py-4 overflow-y-auto">
          {navSections.map((section) => (
            <div key={section.label} className="mb-6">
              <div className="px-5 text-muted text-xs mb-2">
                {section.label}
              </div>
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-5 min-h-12 text-sm transition-colors border-r-2 border-transparent ${
                      isActive ? 'text-fg font-semibold border-gold bg-canvas' : 'text-muted hover:text-fg hover:bg-s3'
                    }`
                  }
                  end={item.to === '/dashboard'}
                >
                  <NavGlyph name={item.icon} />
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="p-4 border-t border-border space-y-3">
          <div className="bg-canvas border border-border rounded-none px-4 py-3">
            <div className="text-muted text-xs mb-0.5 flex items-center justify-between">
              <span>المحفظة</span>
              {!editingPortfolio && (
                <button type="button" onClick={() => { setEditingPortfolio(true); setPortfolioInput(String(portfolioSize || '')); }} className="text-muted hover:text-fg text-xs min-h-8 px-1" title="تعديل" aria-label="تعديل حجم المحفظة">
                  تعديل
                </button>
              )}
            </div>
            {editingPortfolio ? (
              <input
                type="text"
                inputMode="decimal"
                value={portfolioInput}
                onChange={(e) => setPortfolioInput(e.target.value)}
                onBlur={handlePortfolioBlur}
                onKeyDown={(e) => { if (e.key === 'Enter') savePortfolioSize(portfolioInput); }}
                className="carbon-input w-full font-mono text-sm"
                dir="ltr"
                autoFocus
              />
            ) : (
              <div className="font-mono text-fg font-medium">
                {portfolioSize > 0 ? formatCurrency(portfolioSize) : '—'}
              </div>
            )}
          </div>
          {portfolioSize > 0 && (
            <div className="bg-canvas border border-border rounded-none px-4 py-3 mt-2">
              <p className="text-muted text-xs mb-1.5">حرارة المحفظة</p>
              <div className="h-2 bg-s3 overflow-hidden mb-1">
                <div
                  className={`h-full transition-all ${heatBarColor} ${heat.heatPct > 0.08 ? 'animate-pulse' : ''}`}
                  style={{ width: `${heatBarPct}%` }}
                />
              </div>
              <p className="text-xs font-mono text-fg">{(heat.heatPct * 100).toFixed(1)}%</p>
              <p className="text-xs text-muted">{heat.openCount} مراكز مفتوحة · {heat.heatLabel}</p>
            </div>
          )}
          <button type="button" onClick={handleLogout} className="w-full min-h-12 py-2 text-sm text-muted hover:text-red transition-colors rounded-none border border-border hover:border-red">
            تسجيل الخروج
          </button>
        </div>
      </aside>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-canvas border-t border-border z-[30] flex justify-around py-2 safe-area-pb">
        {navSections.flatMap((s) => s.items).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-3 min-h-12 py-2 rounded-none text-xs transition-colors ${isActive ? 'text-fg font-semibold border-t-2 border-gold' : 'text-muted'}`
            }
            end={item.to === '/dashboard'}
          >
            <NavGlyph name={item.icon} />
            <span className="truncate max-w-[4rem]">{item.label}</span>
          </NavLink>
        ))}
        <button type="button" onClick={handleLogout} className="flex flex-col items-center gap-0.5 px-3 min-h-12 py-2 rounded-none text-xs text-muted hover:text-red" title="تسجيل الخروج">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <path d="M6 3H3.5v10H6M9 11.5 12.5 8 9 4.5M12.5 8H6" />
          </svg>
          <span>خروج</span>
        </button>
      </nav>
    </>
  );
}
