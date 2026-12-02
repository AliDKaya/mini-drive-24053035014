# Ara Uygulama 6 karşılaştırması

Kaynak: Kullanıcının eklediği `26-27-bto-303-ara-uygulama-6.md`.

| Kriter | Önceki sürüm | Yeni yerel uygulama |
| --- | --- | --- |
| Üyelik, profil, kota, hesap silme | Profil düzenleme/silme ve kota eksikti | Profil ekranı ve sunucu API'si eklendi |
| İç içe klasör CRUD | Dolu klasör silinmiyordu | Alt içerikle çöp kutusuna taşıma eklendi |
| Dosya yükleme ve önizleme | 10 MB, tür kontrolü ve önizleme yoktu | 3 MB, gerçek içerik kontrolü, küçük resim, görsel/PDF önizleme |
| Çöp kutusu | Yoktu | Liste, alt ağaçla silme, geri yükleme, kalıcı silme, boşaltma |
| Paylaşım | Yoktu | E-postayla görüntüleyici/düzenleyici, alt içeriğe geçiş, değiştirme, kaldırma |
| Güvenli yükleme | Doğrudan istemci yüklemesi | Sunucuda içerik denetimi; istemcinin tablo/Storage yazma yetkisi kapalı |
| Kota | Yoktu | Kullanıcı başına 20 MB; bekleyen/çöpteki dosyalar dahil, SQL kilidiyle kontrol |
| Demo hesaplar | Yoktu | A/B giriş düğmeleri ve kendini tamamlayan demo kurulum işlemi |
| Hakkında | Yoktu | Giriş sonrası iki cümlelik servis seçimi açıklaması |
| Ek özellik | Arama, filtre, ızgara/liste | Korundu |

Yeni sürüm canlıya uygulandı. 22 birim testi ve üretim derlemesi geçti. Gerçek Supabase üzerinde A/B yetki, paylaşım, dosya, çöp kutusu, 20 MB kota ve hesap temizliği kontrolleri başarılı. Vercel üretim adresinde demo giriş, kota, gerçek dosya yükleme/indirme ve özel dosya erişimi de doğrulandı. Ayrıntılar DEGERLENDIRME.txt dosyasındadır.

GitHub yeni yönergede zorunlu değildir. Depo kullanıcının açık isteğiyle public yapılmıştır; önceki private-depo koşulu bu ödev için uygulanmaz.

