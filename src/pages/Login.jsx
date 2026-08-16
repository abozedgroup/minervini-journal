import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveUser, setCurrentUser, loadUser, userExists } from '../utils/storage';

const PIN_REGEX = /^\d{4,6}$/;

export default function Login({ setUser }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [portfolioSize, setPortfolioSize] = useState('');
  const [error, setError] = useState('');

  const handleRegister = (e) => {
    e.preventDefault();
    setError('');
    const user = username.trim().toLowerCase();
    if (!user) {
      setError('أدخل اسم المستخدم');
      return;
    }
    if (!PIN_REGEX.test(pin)) {
      setError('الرقم السري يجب أن يكون 4–6 أرقام');
      return;
    }
    const size = parseFloat(portfolioSize?.replace(/,/g, ''));
    if (!portfolioSize || isNaN(size) || size <= 0) {
      setError('أدخل حجم المحفظة بالدولار');
      return;
    }
    if (userExists(user)) {
      setError('اسم المستخدم موجود مسبقاً — سجّل الدخول');
      return;
    }
    const userData = {
      username: user,
      pin: btoa(pin),
      portfolioSize: size,
    };
    saveUser(user, userData);
    setCurrentUser(user);
    setUser(userData);
    navigate('/dashboard', { replace: true });
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setError('');
    const user = username.trim().toLowerCase();
    if (!user) {
      setError('أدخل اسم المستخدم');
      return;
    }
    if (!pin) {
      setError('أدخل الرقم السري');
      return;
    }
    const userData = loadUser(user);
    if (!userData || userData.pin !== btoa(pin)) {
      setError('اسم المستخدم أو الرقم السري غير صحيح');
      return;
    }
    setCurrentUser(user);
    setUser(userData);
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center p-6">
      <h1 className="font-display text-gold text-4xl mb-2">Minervini Journal</h1>
      <p className="text-muted text-sm mb-8 font-mono">TRADING JOURNAL</p>

      <div className="w-full max-w-sm">
        <div className="flex gap-2 mb-6 border-b border-border pb-2">
          <button
            type="button"
            onClick={() => { setTab('login'); setError(''); }}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              tab === 'login' ? 'bg-s2 text-gold border border-gold/50' : 'text-muted hover:text-fg'
            }`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => { setTab('register'); setError(''); }}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              tab === 'register' ? 'bg-s2 text-gold border border-gold/50' : 'text-muted hover:text-fg'
            }`}
          >
            حساب جديد
          </button>
        </div>

        {error && (
          <p className="text-red text-sm mb-4 text-center">{error}</p>
        )}

        {tab === 'register' ? (
          <form onSubmit={handleRegister} className="space-y-4">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="اسم المستخدم"
              className="w-full bg-s2 border border-border rounded-lg px-4 py-3 text-fg placeholder-muted focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold"
              dir="rtl"
              autoComplete="username"
            />
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="الرقم السري (4–6 أرقام)"
              maxLength={6}
              className="w-full bg-s2 border border-border rounded-lg px-4 py-3 text-fg placeholder-muted focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold"
              dir="rtl"
              autoComplete="new-password"
            />
            <input
              type="text"
              value={portfolioSize}
              onChange={(e) => setPortfolioSize(e.target.value)}
              placeholder="حجم المحفظة (USD)"
              className="w-full bg-s2 border border-border rounded-lg px-4 py-3 text-fg placeholder-muted focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold"
              dir="ltr"
            />
            <button
              type="submit"
              className="w-full bg-gold text-black font-bold py-3 rounded-lg hover:bg-gold/90 transition-colors"
            >
              إنشاء الحساب
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="اسم المستخدم"
              className="w-full bg-s2 border border-border rounded-lg px-4 py-3 text-fg placeholder-muted focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold"
              dir="rtl"
              autoComplete="username"
            />
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="الرقم السري"
              maxLength={6}
              className="w-full bg-s2 border border-border rounded-lg px-4 py-3 text-fg placeholder-muted focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold"
              dir="rtl"
              autoComplete="current-password"
            />
            <button
              type="submit"
              className="w-full bg-gold text-black font-bold py-3 rounded-lg hover:bg-gold/90 transition-colors"
            >
              دخول
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
