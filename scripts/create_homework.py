from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
import sys

ROOT=Path(__file__).resolve().parent.parent
doc=Document()
section=doc.sections[0]
section.page_width=Inches(8.5); section.page_height=Inches(11)
section.top_margin=section.bottom_margin=section.left_margin=section.right_margin=Inches(1)
for style in ['Normal','Title','Heading 1','Heading 2']:
 s=doc.styles[style]; s.font.name='Times New Roman'; s.font.color.rgb=__import__('docx').shared.RGBColor(0,0,0)
 s.element.rPr.rFonts.set(qn('w:eastAsia'),'Times New Roman')
 for key in ['asciiTheme','hAnsiTheme','eastAsiaTheme','cstheme']:
  s.element.rPr.rFonts.attrib.pop(qn('w:'+key),None)
doc.styles['Normal'].font.size=Pt(12)
doc.styles['Normal'].paragraph_format.line_spacing=1.1
doc.styles['Normal'].paragraph_format.space_after=Pt(6)
doc.styles['Title'].font.size=Pt(18)
doc.styles['Heading 1'].font.size=Pt(15)
doc.styles['Heading 1'].paragraph_format.space_before=Pt(12)
doc.styles['Heading 1'].paragraph_format.space_after=Pt(6)
for border in doc.styles['Title'].element.xpath('./w:pPr/w:pBdr/w:bottom'):border.set(qn('w:val'),'nil')

def source(paragraph,label,url):
 paragraph.add_run(' ')
 link=OxmlElement('w:hyperlink')
 rid=paragraph.part.relate_to(url,'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',is_external=True)
 link.set(qn('r:id'),rid)
 run=OxmlElement('w:r'); props=OxmlElement('w:rPr'); size=OxmlElement('w:sz');size.set(qn('w:val'),'20');props.append(size)
 run.append(props);text=OxmlElement('w:t');text.text=label;run.append(text);link.append(run);paragraph._p.append(link)

doc.add_paragraph('Mini Drive ve Web Uygulamaları',style='Title')
doc.add_paragraph('BTÖ-303 Web Tabanlı Programlama\nAli Kaya — 24053035014')
doc.add_heading('1) Sosyal ağlar milyonlarca kaydı nasıl saklar ve hızlı gösterir?',level=1)
p=doc.add_paragraph('Büyük sosyal ağlar verileri tek bir bilgisayarda tutmak yerine birden fazla sunucuya dağıtır. Veritabanını kullanıcı kimliği gibi bir anahtara göre parçalara ayırmaya “sharding” denir. Kopyalama (replikasyon) ise aynı verinin farklı sunucularda bulunmasını sağlar; okuma istekleri bu kopyalara dağıtılabilir. İndeksler, aranan kaydı bulmak için tablonun tamamını tarama ihtiyacını azaltır. Ancak indeksler ek depolama kullanır ve yazma maliyetini artırabilir.')
source(p,'Kaynak: AWS, veritabanı parçalama.','https://aws.amazon.com/what-is/database-sharding/')
source(p,'PostgreSQL, indeksler.','https://www.postgresql.org/docs/current/indexes.html')
p=doc.add_paragraph('Sık istenen sonuçlar önbellekte tutulur. Görseller ve videolar gibi içerikler CDN üzerinden kullanıcıya yakın noktalardan sunulur. Sayfalama ve sonsuz kaydırma sayesinde milyonlarca kayıt aynı anda indirilmez; yalnızca gerekli bölüm getirilir. Ağır işler arka planda yürütülebilir. Bu yöntemler gecikmeyi azaltır; yine de yoğunluk, bağlantı kalitesi veya arızalar nedeniyle yavaşlık yaşanabilir.')
source(p,'Kaynak: Cloudflare, CDN mimarisi.','https://developers.cloudflare.com/reference-architecture/architectures/cdn/')
doc.add_heading('2) Farklı yerlerdeki sunucular nasıl birlikte çalışır?',level=1)
p=doc.add_paragraph('Bir web uygulamasının arayüzü, kimlik doğrulaması, veritabanı ve dosya depolaması farklı veri merkezlerinde bulunabilir. Bu bileşenler internet üzerinden HTTPS ile çalışan API’ler aracılığıyla haberleşir. Yük dengeleyici gelen istekleri uygun sunuculara dağıtır; sağlık denetimleri yanıt vermeyen sunucuların kullanılmasını önlemeye yardımcı olur. Ortak veritabanı veya paylaşılan oturum deposu kullanılması, isteğin farklı bir sunucuya gitmesi durumunda da işlemlerin sürdürülebilmesini sağlar.')
source(p,'Kaynak: Cloudflare, yük dengeleme.','https://www.cloudflare.com/learning/cdn/cdn-load-balance-reliability/')
doc.add_paragraph('Mini Drive için tasarladığım yapıda arayüz Vercel’de, kullanıcı hesapları ve dosya kayıtları Supabase’de, dosyaların kendileri ise Supabase Storage’da tutulur. Tarayıcı, giriş sonrasında aldığı erişim belirteciyle Supabase’e istek gönderir. Veritabanındaki satır düzeyinde güvenlik (RLS) ve depolama politikaları kullanıcının yalnızca kendi verilerine erişmesini sağlar. Böylece bileşenler farklı yerlerde olsa da aynı uygulamanın parçaları olarak çalışır.')
doc.add_heading('3) Yeni cihazdan giriş e-postası nasıl gönderilir?',level=1)
p=doc.add_paragraph('Başarılı bir girişten sonra sistem giriş olayını kaydeder ve önceki oturumlarla karşılaştırır. Yeni cihaz veya olağandışı konum algılandığında bir bildirim oluşturulabilir. Sunucu tarafındaki işlem, e-posta sağlayıcısının API’sini ya da SMTP hizmetini kullanarak “Bu giriş size mi ait?” mesajını gönderir. Gönderim kuyruk üzerinden arka planda yapılabilir; böylece kullanıcı e-postanın gönderilmesini beklemek zorunda kalmaz.')
source(p,'Kaynak: Auth0, yeni cihazdan giriş algılama.','https://support.auth0.com/center/s/article/Detect-user-login-from-different-device-or-location')
source(p,'Amazon SES, e-posta API’si.','https://docs.aws.amazon.com/ses/latest/dg/send-email-api.html')
p=doc.add_paragraph('Zaman bilgisi sunucunun kaydettiği zaman damgasından alınır. Tarayıcı ve işletim sistemi bilgileri User-Agent veya desteklenen istemci ipuçlarından tahmin edilebilir; bunlar değiştirilebilir ve kesin cihaz kimliği değildir. Konum çoğunlukla isteğin IP adresinin bir GeoIP veritabanıyla eşleştirilmesiyle yaklaşık olarak belirlenir. VPN, mobil ağ veya proxy nedeniyle gösterilen şehir yanlış olabilir. Kesin GPS konumu ise ayrıca kullanıcı izni gerektirir. Giriş uyarısının gelmesi, tek başına hesabın ele geçirildiği anlamına gelmez.')
source(p,'Kaynak: MDN, User-Agent.','https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/User-Agent')
source(p,'MaxMind, IP konum doğruluğu.','https://support.maxmind.com/knowledge-base/articles/maxmind-geolocation-accuracy')
doc.add_heading('4) Video kalitesi internet hızına göre nasıl ayarlanır?',level=1)
p=doc.add_paragraph('Uyarlanabilir bit hızlı yayın (Adaptive Bitrate Streaming, ABR) yönteminde video farklı çözünürlük ve bit hızlarında kodlanır ve kısa parçalara bölünür. HLS veya MPEG-DASH gibi sistemlerde oynatıcı bir manifest listesinden uygun sürümü seçer. İndirme hızını, tamponda kalan süreyi ve cihazın oynatma özelliklerini değerlendirerek sıradaki parçanın kalitesini değiştirebilir. Bağlantı yavaşlarsa daha düşük bit hızlı sürüme geçerek donmayı azaltır; bağlantı yeterliyse kaliteyi yükseltir. Ölçüm yalnızca bağlantının teorik hızına dayanmaz.')
source(p,'Kaynak: MDN, uyarlanabilir yayın.','https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Audio_and_video_delivery/Setting_up_adaptive_streaming_media_sources')
doc.add_paragraph('Kalitenin başlıca bileşenleri çözünürlük (örneğin 720p veya 1080p), bit hızı, kare hızı (FPS), kullanılan kodek ve sıkıştırma ayarlarıdır. Renk derinliği, HDR ve sesin kodeği/bit hızı da deneyimi etkiler. Aynı çözünürlükteki iki video farklı bit hızı veya kodek nedeniyle farklı görünebilir. Daha yüksek çözünürlük her koşulda daha iyi görüntü sağlamaz; kaynak görüntünün niteliği ve sıkıştırma düzeyi de önemlidir.')
doc.add_heading('5) Mini Drive platformunun Vercel bağlantısı',level=1)
url=sys.argv[1] if len(sys.argv)>1 else None
if url:
 p=doc.add_paragraph();source(p,url,url)
else:
 doc.add_paragraph('Canlı yayın henüz tamamlanmadı. Doğrulanan Vercel bağlantısı teslimden önce bu alana eklenecektir.')
doc.add_heading('6) Ara sınav kâğıdı paylaşımı için e-posta adresi (isteğe bağlı)',level=1)
doc.add_paragraph('')
doc.core_properties.title='Mini Drive ve Web Uygulamaları'
doc.core_properties.author='Ali Kaya'
out=ROOT/'teslim'/'Mini_Drive_Odev_Yanitlari.docx';out.parent.mkdir(exist_ok=True)
doc.save(out)
plain=[]
for p in doc.paragraphs:
 text=''.join(p._p.itertext()) if p._p.xpath('./w:hyperlink') else p.text
 # Native Word text including hyperlinks, without duplicated run rendering.
 text=''.join(p._p.xpath('.//w:t/text()'))
 plain.append(text)
(out.parent/'Mini_Drive_Odev_Yanitlari.txt').write_text('\n\n'.join(plain),encoding='utf-8')
print(out)
print('Paragraphs:',len(doc.paragraphs),'Words:',len(' '.join(plain).split()))
