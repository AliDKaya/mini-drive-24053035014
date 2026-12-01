Canlı adres: https://mini-drive-24053035014.vercel.app/

# Mini Drive

Mini Drive öğrencilerin ders notlarını, proje dosyalarını ve kişisel belgelerini tek yerde düzenlemesi için geliştirilmiştir. Her kullanıcı kendi hesabıyla giriş yapar. Dosyalarını yükleyebilir, indirebilir, yeniden adlandırabilir ve açıklamalarını düzenleyebilir. Klasörler oluşturup dosyalarını klasörler arasında taşıyabilir. Arama, tür filtresi, sıralama ve sayfalama dosyaları bulmayı kolaylaştırır. Başka bir kullanıcının kayıtlarına ve dosyalarına erişim veritabanı ve Storage politikalarıyla engellenir.

## Teknoloji ve kapsam

Next.js, TypeScript, React, Supabase Auth, PostgreSQL, Supabase Storage ve Zod. Vercel üzerinde yayınlanmak üzere hazırlanmıştır. Önceki Laravel/Next.js ödevlerinin işlevsel kriterleri bu yapıya uyarlanmıştır; Eloquent/Prisma kullanılmaz. Sunucu tarafındaki veri kuralları SQL constraint, trigger, foreign key ve RLS ile uygulanır. Dosyalar Vercel üzerinden geçirilmeden doğrudan özel Supabase bucket'ına yüklenir.

## Varlıklar ve ilişkiler

- `profiles`: Supabase Auth kullanıcısına bağlı profil.
- `folders`: Kullanıcıya ait klasör; isteğe bağlı üst klasörü bulunur.
- `files`: Kullanıcıya ait dosyanın adı, açıklaması, türü, boyutu ve Storage yolu.

```mermaid
erDiagram
    PROFILES ||--o{ FOLDERS : owns
    PROFILES ||--o{ FILES : owns
    FOLDERS o|--o{ FOLDERS : contains
    FOLDERS o|--o{ FILES : contains
    PROFILES { uuid id PK }
    FOLDERS { uuid id PK
        uuid user_id FK
        uuid parent_id FK
        text name }
    FILES { uuid id PK
        uuid user_id FK
        uuid folder_id FK
        text name
        text description
        text storage_path UK
        bigint size }
```

## İş kuralları

1. Dosya en fazla 10 MB olabilir; boş dosya reddedilir. İstemci kontrolüne ek olarak Storage bucket limiti ve SQL boyut kontrolü vardır.
2. Aynı kullanıcıya ait aynı konumda, büyük/küçük harf farkıyla bile aynı adlı iki dosya veya iki klasör oluşturulamaz. Dosya ve klasör adları ayrı ad alanlarıdır. SQL unique index ile uygulanır.
3. Dosya veya alt klasör içeren klasör silinemez (`ON DELETE RESTRICT`).
4. Klasör kendisine veya alt klasörüne taşınamaz. SQL trigger döngüyü engeller.
5. Dosya ve klasör yalnızca aynı kullanıcıya ait bir klasöre taşınabilir (birleşik foreign key).

İstemci kuralları `src/lib/rules.ts`, otoriter veritabanı kuralları `supabase/migrations/001_mini_drive.sql` içindedir.

## Yerelde çalıştırma

Node.js 22 veya üzeri kullanın.

1. Depoyu klonlayın ve proje klasörüne girin.
2. `npm ci` çalıştırın.
3. `.env.example` dosyasını `.env.local` olarak kopyalayın.
4. Supabase'de yeni proje oluşturun. SQL Editor üzerinden `supabase/migrations/001_mini_drive.sql` içeriğini bir kez çalıştırın. Bu migration yalnızca yeni Mini Drive projesi içindir.
5. Supabase proje URL’si ve publishable anahtarını `.env.local` dosyasına ekleyin. Service role anahtarı kullanmayın.
6. Supabase Authentication > URL Configuration alanında Site URL ve izin verilen redirect adreslerine yerelde `http://localhost:3000`, yayında gerçek Vercel adresini ekleyin.
7. `npm run dev` çalıştırıp terminaldeki yerel adresi açın. Hesap oluşturup gerekiyorsa e-posta doğrulamasını tamamlayın.
8. `npm test`, `npm run typecheck` ve `npm run build` ile kontrol edin.

## Örnek veri

Gerçek ve doğrulanmış bir test hesabıyla `.env.local` içine geçici `SEED_EMAIL` ve `SEED_PASSWORD` ekleyip `npm run seed` çalıştırın. İşlem 10 klasör ve her birinde indirilebilir bir metin dosyası oluşturur; tekrar çalıştırıldığında aynı kayıtları çoğaltmaz. Ardından bu iki geçici ortam değişkenini kaldırın. Gerçek Auth hesabı sahte profillerle çoğaltılmaz; 10 kullanıcı kriteri otomatik karşılanmış sayılmaz.

## Vercel yayını

1. Kaynağı private GitHub deposuna gönderin.
2. Vercel'de Add New > Project ile depoyu içe aktarın; framework Next.js.
3. `.env.example` içindeki iki `NEXT_PUBLIC_SUPABASE_*` değişkenini Vercel ortamına ekleyin. Bunlar kullanıcı oturumuyla çalışan herkese açık istemci yapılandırmasıdır; yetkilendirme RLS ile yapılır.
4. Deploy işlemini başlatın; üretim adresini Supabase URL Configuration'a ekleyin.
5. Canlı ortamda kayıt/giriş, dosya yükleme-indirme ve klasör CRUD akışlarını doğrulayın. README'nin ilk satırını ve Word belgesinin 5. yanıtını gerçek adresle güncelleyin.

## Test kapsamı ve sınırlar

15 birim testi ad doğrulama, boyut sınırı, boş klasör kuralı ve veri biçimlendirmesini sınar. Bunlar canlı CRUD ve RLS testlerinin yerine geçmez. Canlı kontrol listesi `docs/CANLI_KONTROL.md` içindedir. Bucket özeldir; indirme kullanıcı oturumuyla yapılır. Dosyalar yalnızca indirilir, yüklenen HTML/SVG tarayıcıda uygulamanın kökeninde çalıştırılmaz. Fiziksel dosya silme ile metadata silme farklı servis çağrılarıdır; atomik değildir. İkinci çağrı başarısız olursa listede kalan kaydı yeniden silmek gerekebilir. Yarım kalan yüklemelerde temizleme denenir, temizleme hatası kullanıcıya bildirilir.

## Teslim

`teslim/Mini_Drive_Odev_Yanitlari.docx` ve `.txt` aynı soruların yanıtlarını içerir. LMS görseline göre metinsel veya TXT teslimi de kabul edilmektedir. Öğrencinin kendi yansıtmasını yazması için `docs/YANSITMA.md` bulunur. Eksik veya doğrulanmamış kriterler `DEGERLENDIRME.txt` içinde açıkça ayrılır.
