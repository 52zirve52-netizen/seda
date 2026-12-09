import React, { useState } from 'react';
import { Lock, User, KeyRound, ArrowRight, BookOpen } from 'lucide-react';

interface LoginViewProps {
  defaultUsername: string;
  needsSetup: boolean;
  onTeacherAuthSuccess: (token: string, username: string) => void;
  onParentLoginSuccess: (accessCode: string) => void;
  initialParentCode?: string;
}

export const LoginView: React.FC<LoginViewProps> = ({
  defaultUsername,
  needsSetup,
  onTeacherAuthSuccess,
  onParentLoginSuccess,
  initialParentCode = '',
}) => {
  const [mode, setMode] = useState<'teacher' | 'parent'>(initialParentCode ? 'parent' : 'teacher');
  const [username, setUsername] = useState(defaultUsername);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [parentCode, setParentCode] = useState(initialParentCode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleTeacherSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (needsSetup) {
        if (password.length < 6) {
          setError('Şifre en az 6 karakter olmalıdır.');
          setLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          setError('Girilen şifreler eşleşmiyor.');
          setLoading(false);
          return;
        }
        const res = await fetch('/api/auth/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: username.trim(), password }),
        });
        const data = (await res.json()) as { token?: string; username?: string; error?: string };
        if (!res.ok || !data.token) {
          setError(data.error || 'Kurulum tamamlanamadı.');
          return;
        }
        onTeacherAuthSuccess(data.token, data.username || username);
      } else {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: username.trim(), password }),
        });
        const data = (await res.json()) as { token?: string; username?: string; error?: string };
        if (!res.ok || !data.token) {
          setError(data.error || 'Kullanıcı adı veya şifre hatalı.');
          return;
        }
        onTeacherAuthSuccess(data.token, data.username || username);
      }
    } catch {
      setError('Sunucuya bağlanılamadı. Lütfen tekrar deneyin.');
    } finally {
      setLoading(false);
    }
  }

  async function handleParentSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!parentCode.trim()) {
      setError('Lütfen öğretmeninizden aldığınız veli erişim kodunu girin.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/parent/access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessCode: parentCode.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Erişim kodu doğrulanamadı.');
        return;
      }
      onParentLoginSuccess(parentCode.trim().toUpperCase());
    } catch {
      setError('Veli portalına bağlanılamadı.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            BilgeTYMM
          </span>
          <div className="hidden md:flex items-center gap-4 text-sm text-slate-600">
            <a
              href="https://bilgebt.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              BilgeBT Kaynağı
            </a>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap shrink-0">TYMM Bilişim Teknolojileri</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setError('');
              setMode(mode === 'teacher' ? 'parent' : 'teacher');
            }}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {mode === 'teacher' ? 'Veli Portalına Geç' : 'Öğretmen Girişine Geç'}
          </button>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-stretch gap-10 px-6 py-10 lg:grid-cols-12">
        <section className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-8 pb-6">
            <p className="text-xs font-medium text-blue-700">
              Türkiye Yüzyılı Maarif Modeli · bilgebt.com İçerik Entegrasyonu
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
              Ders yoklaması, ders sonu geri bildirimi ve veli katılımı tek çalışma alanında.
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
              5. ve 6. sınıf Bilişim Teknolojileri ve Yazılım derslerinde BilgeBT temalarını işleyin, her dersin sonunda her öğrenci için TYMM dereceli gözlem ölçeğiyle geri bildirim kaydedin ve velileri ev etkinlikleriyle sürece dahil edin.
            </p>
          </div>

          <div className="relative flex-1 min-h-[280px] bg-slate-100">
            <img
              src="/src/assets/images/bilgebt_classroom_hero_1796807856091.jpg"
              alt="Bilişim Teknolojileri sınıfında bilgisayar ve robotik kodlama çalışması"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 grid grid-cols-1 gap-3 text-white sm:grid-cols-3">
              <div className="rounded-lg bg-slate-950/65 px-3.5 py-2.5 backdrop-blur-sm">
                <div className="text-xs text-slate-300">Müfredat Uyumu</div>
                <div className="mt-0.5 text-sm font-semibold">TYMM 5. &amp; 6. Sınıf</div>
              </div>
              <div className="rounded-lg bg-slate-950/65 px-3.5 py-2.5 backdrop-blur-sm">
                <div className="text-xs text-slate-300">Ölçme Aracı</div>
                <div className="mt-0.5 text-sm font-semibold">4 Düzeyli Gözlem Ölçeği</div>
              </div>
              <div className="rounded-lg bg-slate-950/65 px-3.5 py-2.5 backdrop-blur-sm">
                <div className="text-xs text-slate-300">Aile Bağlantısı</div>
                <div className="mt-0.5 text-sm font-semibold">Kodlu Veli Portalı</div>
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 flex flex-col justify-center">
          <div className="rounded-2xl border border-slate-200 bg-white p-8">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('teacher');
                }}
                className={`flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'teacher' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Öğretmen Girişi
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('parent');
                }}
                className={`flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'parent' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Veli Portalı
              </button>
            </div>

            {mode === 'teacher' ? (
              <form onSubmit={handleTeacherSubmit} className="mt-6 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    {needsSetup ? 'İlk Kurulum · Öğretmen Şifrenizi Tanımlayın' : 'Öğretmen Oturumu Aç'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {needsSetup
                      ? 'Seda_DRKY hesabınızı etkinleştirmek için kullanacağınız şifreyi belirleyin. Şifre sunucuda güvenli özet (hash) olarak saklanır.'
                      : 'Yoklama, BilgeBT ders planı ve veli bilgilendirme paneline erişin.'}
                  </p>
                </div>

                <div>
                  <label htmlFor="teacher-username" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Kullanıcı Adı
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="teacher-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      autoComplete="username"
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="teacher-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                    {needsSetup ? 'Belirleyeceğiniz Şifre' : 'Şifre'}
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="teacher-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={needsSetup ? 'new-password' : 'current-password'}
                      placeholder="Şifrenizi girin"
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                </div>

                {needsSetup && (
                  <div>
                    <label htmlFor="teacher-password-confirm" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Şifre Tekrar
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="teacher-password-confirm"
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        autoComplete="new-password"
                        placeholder="Şifreyi tekrar girin"
                        required
                        className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {error && (
                  <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  <span>{loading ? 'Doğrulanıyor...' : needsSetup ? 'Hesabı Etkinleştir ve Giriş Yap' : 'Giriş Yap'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleParentSubmit} className="mt-6 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">Veli Bilgilendirme ve Katılım Portalı</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Öğretmeninizden aldığınız öğrenci erişim kodunu girerek ders yoklamasını, TYMM geri bildirimini ve ev etkinliğini görüntüleyin.
                  </p>
                </div>

                <div>
                  <label htmlFor="parent-code" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Veli Erişim Kodu
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="parent-code"
                      type="text"
                      value={parentCode}
                      onChange={(e) => setParentCode(e.target.value.toUpperCase())}
                      placeholder="Örn: 5A-ELIF-101"
                      required
                      className="font-mono w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 uppercase focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                </div>

                {error && (
                  <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  <span>{loading ? 'Kontrol Ediliyor...' : 'Öğrenci Raporunu Aç'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <div className="border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setParentCode('5A-ELIF-101');
                      setError('');
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-blue-700" />
                    <span>Örnek Veli Kodu Doldur (5A-ELIF-101 · Elif Yılmaz)</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
