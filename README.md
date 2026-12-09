# BilgeTYMM — Sınıf, Yoklama ve Veli Katılım Platformu

Türkiye Yüzyılı Maarif Modeli (TYMM) Bilişim Teknolojileri ve Yazılım dersi (5. ve 6. sınıf) için **bilgebt.com** içerik havuzuyla uyumlu yoklama, ders sonu geri bildirim ve veli bilgilendirme uygulaması.

## GitHub Pages'te Sorunsuz Yayınlama (Beyaz Ekran Çözümü)

Bu proje hem Node/Express sunucu modunda hem de **GitHub Pages** üzerinde tamamen statik web sitesi olarak çalışacak şekilde yapılandırılmıştır (`base: './'` ve tarayıcı içi güvenli depolama desteği).

1. Tüm proje dosyalarını GitHub deponuzun (`main` dalı) kök dizinine yükleyin.
2. GitHub deponuzda **Settings → Pages** bölümünü açın.
3. **Build and deployment → Source** seçeneğini **GitHub Actions** olarak seçin.
4. Dahili `.github/workflows/deploy.yml` iş akışı `npm run build` komutunu çalıştırıp `dist/` klasörünü otomatik olarak yayınlayacaktır.

> Not: GitHub Pages'te **Branch (main / root)** seçildiğinde tarayıcı derlenmemiş `.tsx` dosyalarını doğrudan çalıştıramadığı için beyaz ekran hatası oluşur. **Source: GitHub Actions** seçildiğinde site sorunsuz açılır.
