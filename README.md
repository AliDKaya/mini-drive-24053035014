Canlı adres: https://mini-drive-24053035014.vercel.app/

# Mini Drive — BTÖ-303 Ara Uygulama 6

Ali Kaya — 24053035014. Next.js, TypeScript ve Supabase ile dosya yönetimi uygulaması. Kullanıcı kendi alanında klasörler oluşturur ve dosyalarını düzenler. Dosya ve klasörleri kayıtlı kullanıcılarla görüntüleyici veya düzenleyici olarak paylaşabilir. Silinen öğeler çöp kutusundan geri alınabilir. İç içe klasörler, arama, filtreler ve liste/ızgara görünümü bulunur. Gerçek dosyalar özel Supabase Storage deposunda, kayıtlar PostgreSQL'de tutulur.

> Yeni yönergeye uyarlanan ikinci sürüm yerelde hazırlanmıştır. `002_assignment6.sql` ve sunucu anahtarı canlı ortamda uygulanmadan bu sürüm yayınlanmamalıdır. İlk canlı sürümün doğrulamaları yeni modüllerin doğrulandığı anlamına gelmez.

## Kurulum

1. Node.js 22+ ile `npm ci` çalıştırın.
2. `.env.example` dosyasını `.env.local` olarak kopyalayın.
3. Yeni Supabase projesinde `supabase/migrations/001_mini_drive.sql`, ardından `002_assignment6.sql` çalıştırın. Mevcut ilk sürümde yalnızca 002 gerekir. Migration'ları tekrar çalıştırmayın.
4. Supabase URL, publishable anahtarı ve yalnızca sunucuda kullanılan `SUPABASE_SERVICE_ROLE_KEY` değerini ortam değişkenlerine ekleyin. Gerçek anahtarları repoya göndermeyin.
5. Auth Site URL'yi uygulamanın adresine ayarlayın.
6. `npm run dev`, ardından demo kurmak için `npm run seed` çalıştırın. Sunucu farklı porttaysa `APP_URL` ayarlayın.
7. `npm test`, `npm run typecheck`, `npm run build` kontrollerini çalıştırın. Çalışan sunucuda `APP_URL` ile `npm run test:live` canlı A/B akışını denetler.

## Demo hesaplar

Giriş sayfasında görünür ve tek düğmeyle giriş yapılabilir:

| Hesap | E-posta | Şifre |
| --- | --- | --- |
| A | a@demo.com | Demo1234 |
| B | b@demo.com | Demo1234 |

`POST /api/demo` yalnızca bu iki sabit, herkese açık demo hesabını hazırlar; girdi kabul etmez. Demo A'da üç seviyeli klasörler, gerçek PNG dosyaları ve B ile düzenleyici olarak paylaşılan klasör oluşturulur. Demo verileri kişisel belgeler için kullanılmamalıdır. Hesap silinirse demo kurulum işlemi yeniden oluşturabilir.

## Modüller ve güvenlik

- Üyelik, profil adı düzenleme, kullanılan alan ve hesap silme.
- Klasör oluşturma, iç içe gezinme, ad değiştirme, taşıma ve alt ağaçla çöpe taşıma.
- Dosya yükleme ilerlemesi, küçük resim, sayfa içinde görsel/PDF önizleme, özgün adla indirme.
- Çöp listesi, geri yükleme, kalıcı silme ve boşaltma. Geri yüklemede ad çakışması güvenli bir ekle çözülür.
- E-postayla paylaşım, miras alınan viewer/editor izni, izin değiştirme ve kaldırma. Silme ve paylaşım yönetimi yalnızca sahibindedir.
- Sunucuda gerçek içerikten MIME belirleme, uzantı uyumu, 3 MB dosya sınırı. Yalnızca JPG, PNG, WEBP ve PDF kabul edilir.
- PostgreSQL işlem kilidiyle kullanıcı başına 20 MB kota. Çöpteki ve bekleyen dosyalar kotaya dahildir; paylaşılan klasöre yüklenen dosya klasör sahibinin kotasına yazılır.
- Tarayıcının tablo yazma ve doğrudan Storage erişimi kapalıdır. Sunucu her istekte Auth kullanıcısını doğrular; SQL komutları her işlemde yetki denetler. Dosyalar süreli, sonradan iptal edilemeyen bağlantılar yerine yetki kontrollü endpoint üzerinden sunulur.
- Yükleme `pending`, kalıcı silme `deleting` durumuyla izlenir. Storage başarısızsa tamamlandı sonucu dönülmez; sonraki işlemde temizlik yeniden denenir. İki servis arasında tek dağıtık transaction olmadığı için yarıda kalan işlemler kalıcı durumlarla onarılır.

## Veri modeli

```mermaid
erDiagram
 PROFILES ||--o{ FOLDERS : owns
 PROFILES ||--o{ FILES : owns
 FOLDERS o|--o{ FOLDERS : contains
 FOLDERS o|--o{ FILES : contains
 PROFILES ||--o{ SHARES : grants
 PROFILES ||--o{ SHARES : receives
```

## Vercel

Next.js projesi olarak dağıtın. `.env.example` içindeki üç değişkeni Vercel ortamına ekleyin. Service role anahtarında `NEXT_PUBLIC_` öneki kullanmayın. Migration ve ortam kurulumu bitince üretime dağıtın, demo kurulumunu ve canlı testleri çalıştırın. Gizli sekmede giriş sayfasının açıldığını da doğrulayın.

Yönerge karşılaştırması `docs/GEREKSINIM_KONTROLU.md` içindedir. Bu ödevde GitHub zorunlu değildir; depo kullanıcının isteğiyle public'tir. Ödev yanıtları `teslim/` klasöründe, canlı doğrulama durumu `DEGERLENDIRME.txt` içindedir.
