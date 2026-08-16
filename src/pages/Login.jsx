import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveUser, setCurrentUser, loadUser } from '../utils/storage';

const PIN_REGEX = /^\d{4,6}$/;

export default function Login({ setUser }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState('login');
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [portfolioSize, setPortfolioSize] = useState('');
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState({});

  const handleRegister = (e) => {
    e.preventDefault();
    setError('');
    const nextFields = {};
    const user = username.trim().toLowerCase();
    if (!user) nextFields.username = 'أدخل اسم المستخدم';
    if (!PIN_REGEX.test(pin)) nextFields.pin = 'الرقم السري يجب أن يكون 4-6 أرقام';
    const size = parseFloat(portfolioSize?.replace(/,/g, ''));
    if (!portfolioSize || isNaN(size) || size <= 0) nextFields.portfolio = 'أدخل حجم المحفظة بالدولار';
    if (Object.keys(nextFields).length) {
      setFieldError(nextFields);
      setError('أكمل الحقول المطلوبة');
      return;
    }
    setFieldError({});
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
    const nextFields = {};
    const user = username.trim().toLowerCase();
    if (!user) nextFields.username = 'أدخل اسم المستخدم';
    if (!pin) nextFields.pin = 'أدخل الرقم السري';
    if (Object.keys(nextFields).length) {
      setFieldError(nextFields);
      setError('أكمل الحقول المطلوبة');
      return;
    }
    const userData = loadUser(user);
    if (!userData || userData.pin !== btoa(pin)) {
      setFieldError({ username: true, pin: true });
      setError('اسم المستخدم أو الرقم السري غير صحيح');
      return;
    }
    setFieldError({});
    setCurrentUser(user);
    setUser(userData);
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="min-h-[100dvh] bg-canvas flex flex-col">
      <a href="#login-form" className="skip-link">تخطي إلى النموذج</a>
      <div className="h-8 bg-s2 text-muted text-xs flex items-center px-6 tracking-caption">
        دفتر تداول محلي. البيانات تبقى على هذا الجهاز.
      </div>
      <header className="h-12 border-b border-border flex items-center px-6">
        <span className="text-sm text-fg">Minervini Journal</span>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <h1 className="font-display text-[42px] leading-[1.2] text-fg mb-2">
            {tab === 'register' ? 'حساب جديد' : 'تسجيل الدخول'}
          </h1>
          <p className="text-muted text-lg mb-8 max-w-[65ch]">
            دفتر قرارات وفق قواعد مينيرفيني. بدون سيرفر، بدون بريد.
          </p>

          <div className="flex border-b border-border mb-6" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => { setTab('login'); setError(''); setFieldError({}); }}
              className={`flex-1 py-4 px-5 text-sm rounded-none transition-colors duration-200 ${
                tab === 'login'
                  ? 'text-fg font-semibold border-b-2 border-gold'
                  : 'text-muted hover:text-fg'
              }`}
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              onClick={() => { setTab('register'); setError(''); setFieldError({}); }}
              className={`flex-1 py-4 px-5 text-sm rounded-none transition-colors duration-200 ${
                tab === 'register'
                  ? 'text-fg font-semibold border-b-2 border-gold'
                  : 'text-muted hover:text-fg'
              }`}
            >
              حساب جديد
            </button>
          </div>

          {error && (
            <p className="text-red text-sm mb-4" role="alert">{error}</p>
          )}

          {tab === 'register' ? (
            <form id="login-form" onSubmit={handleRegister} className="space-y-4" noValidate>
              <div className="flex flex-col gap-2">
                <label htmlFor="reg-username" className="text-sm text-fg">اسم المستخدم</label>
                <input
                  id="reg-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={`carbon-input w-full ${fieldError.username ? 'carbon-input-error' : ''}`}
                  dir="rtl"
                  autoComplete="username"
                  aria-invalid={Boolean(fieldError.username)}
                />
                {fieldError.username && typeof fieldError.username === 'string' && (
                  <p className="text-xs text-red">{fieldError.username}</p>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="reg-pin" className="text-sm text-fg">الرقم السري</label>
                <input
                  id="reg-pin"
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  maxLength={6}
                  className={`carbon-input w-full ${fieldError.pin ? 'carbon-input-error' : ''}`}
                  dir="rtl"
                  autoComplete="new-password"
                  aria-invalid={Boolean(fieldError.pin)}
                />
                <p className="text-xs text-muted-subtle">من 4 إلى 6 أرقام</p>
                {fieldError.pin && typeof fieldError.pin === 'string' && (
                  <p className="text-xs text-red">{fieldError.pin}</p>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="reg-portfolio" className="text-sm text-fg">حجم المحفظة (USD)</label>
                <input
                  id="reg-portfolio"
                  type="text"
                  value={portfolioSize}
                  onChange={(e) => setPortfolioSize(e.target.value)}
                  className={`carbon-input w-full ${fieldError.portfolio ? 'carbon-input-error' : ''}`}
                  dir="ltr"
                  aria-invalid={Boolean(fieldError.portfolio)}
                />
                {fieldError.portfolio && (
                  <p className="text-xs text-red">{fieldError.portfolio}</p>
                )}
              </div>
              <button type="submit" className="carbon-btn w-full">
                إنشاء الحساب
              </button>
            </form>
          ) : (
            <form id="login-form" onSubmit={handleLogin} className="space-y-4" noValidate>
              <div className="flex flex-col gap-2">
                <label htmlFor="login-username" className="text-sm text-fg">اسم المستخدم</label>
                <input
                  id="login-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={`carbon-input w-full ${fieldError.username ? 'carbon-input-error' : ''}`}
                  dir="rtl"
                  autoComplete="username"
                  aria-invalid={Boolean(fieldError.username)}
                />
                {fieldError.username && typeof fieldError.username === 'string' && (
                  <p className="text-xs text-red">{fieldError.username}</p>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="login-pin" className="text-sm text-fg">الرقم السري</label>
                <input
                  id="login-pin"
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  maxLength={6}
                  className={`carbon-input w-full ${fieldError.pin ? 'carbon-input-error' : ''}`}
                  dir="rtl"
                  autoComplete="current-password"
                  aria-invalid={Boolean(fieldError.pin)}
                />
                {fieldError.pin && typeof fieldError.pin === 'string' && (
                  <p className="text-xs text-red">{fieldError.pin}</p>
                )}
              </div>
              <button type="submit" className="carbon-btn w-full">
                دخول
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
