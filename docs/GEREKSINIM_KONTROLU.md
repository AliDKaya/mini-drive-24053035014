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

Yeni kodun üretim derlemesi geçti. Yeni migration ve sunucu anahtarı canlı ortamda uygulanmadan bu maddeler tamamlanmış sayılmaz. Canlı A/B yetki ve gerçek dosya testleri ayrıca çalıştırılacaktır. Eski sürümün sekiz SQL testi yeni modüllerin doğrulandığı anlamına gelmez.

GitHub yeni yönergede zorunlu değildir. Depo kullanıcının açık isteğiyle public yapılmıştır; önceki private-depo koşulu bu ödev için uygulanmaz.
