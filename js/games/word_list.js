/* Kelime Avı için yaygın Türkçe kelimeler (3-7 harf). */
(function (root) {
    const W = `
ada ağa ağı ağaç ağır ağız ağla ahır ahşap akıl akış akım akrep aksi akşam alan alay alet alev alın alış alkış almak alt altı altın ama amaç amca ana anahtar anı anla anlam ant ara araba aracı aralık arı arka arkadaş arma armut arpa arsa arslan artı as asa asi askı asker aslan ası aşçı aşı aşk aşka at ata ateş atık atlas atlet atma av avcı avlu ay ayak ayar ayaz aydın ayet ayı ayna ayran ayva az azık
baba bacak bacı badem bağ bağış bahar bahçe bakan bakır bal balık balkon balon bant bar bardak barış basit başa başak başka batı bavul bay bayan bayır bayrak bebek beden bek bekle bel belge ben benek beniz beraber beri beş beyaz beyin bez bezir bıçak bil bilet bilgi bina bir birlik bit biber bitki biz boğa boğaz bol bomba bora borç boru bostan boy boya boyun boz bozuk bu buğday bucak bugün buhar bulut bura burun buz buzul büyük
cam cami can canlı cebir cefa ceket cep cesur ceviz cevap cilt cin cins cisim civar cuma çadır çağ çakal çalış çam çamur çan çanta çar çare çarşı çatal çatı çay çaydan çekiç çember çene çeşit çeşme çevre çiçek çift çiftçi çiğ çiğdem çilek çim çini çir çizgi çocuk çok çorba çöl çöp çörek çubuk çuval
dağ daha dal dalga dam damla dana dans dar darı dava davul dayı dede defne defter değer değil değnek deli demir deniz derin deri ders dert deve dev devir dış diken dil dilek dinç din dip direk diş diz doğa doğru dokuz dolap dolma dolu domates don dost dönem dört dua dudak duman durak durum duş duvar duygu düğme düğün dün dünya düş düz
ebe ecel ecza ek ekim ekin ekmek ekşi el elbise elçi elde elek elma emek emir en enerji engel enli ense erik erkek erken eski eş eşek eşik eşya et etek etki ev evet evrak evren ezgi
fakir fal fare fasulye fayda fener fes fiil fikir fil film fincan fırça fırın fırtına fiyat fidan fidye fis fiş fon fular
gaga gaz gazete gece gel gelin gemi genç genel gerçek geri gez gezi gibi gida gitar giysi göl gölge gömlek gönül göz gözlük güç gül gülme gümüş gün güneş güney gür güven güz
hafta hak hal hala hali halı halk ham hamur hane hangi hap hareket harf harita hasta hat hava havuç havuz hayal hayat hayır hayvan hazır hece hedef hediye hem hemşire hep her herkes hız hızlı hiç hikaye hoş hurma huzur
ırk ırmak ısı ışık ız iç içki iğne iki ikiz ilaç ilçe ile ileri ilgi ilk ilke imza inanç ince inci incir inek insan ip ipek iri isim iş işçi işte iyi iz izin
jale jilet
kaba kabak kader kadın kafa kafes kağıt kahve kale kalem kalın kalp kama kamış kan kanat kanepe kap kapı kar kara karar kardeş karga karın karınca karşı kart kas kasa kase kaş kat katı kavak kavun kaya kaygı kaz kazan kebap keçi kedi kek kel kelebek kelime kemer kemik kent kenar kepçe kere kese kesik keski keyif kez kılıç kır kırmızı kısa kış kıta kız kızak kibrit kil kilit kim kimse kira kiraz kişi kitap koç kod kol koku koltuk kolay komşu konak konu kova koyun koz kömür köpek köprü kör köşe kötü köy kral kum kumaş kurt kuru kurş kuş kutu kuyu kuzu küçük kül küpe kürek
lale lamba leke lezzet liman limon lira lise liste lokum
maden mahalle makas makine mal mama mana mandal mangal masa masal maske maşa mavi maya mektup melek meme mendil merak mercek mermer mesaj meslek meşe meyve mezar mısır mide mil milli mimar minder misafir mor motor mum muz mutfak mutlu mühür müzik
nal nam nar narin nasıl nazik ne nehir nem nerede neşe nine nisan not numara nur
oba ocak oda odun ok okul okuma okyanus olay olgun omuz on onur orak orman orta oruç otel otobüs oyun oyuncak
öbür öğle öğrenci ödev ödül öfke öğün ölçü ömür ön önce önlük örnek örtü öte ötmek öykü öz özel özlem
pabuç padişah palto pamuk pamuklu para parça park parmak pasta patates pazar pazı pek pembe perde peri peynir pide pilav pire pis pul pınar plaj
raf rahat rakam ray razı rehber renk resim rıhtım rüya rüzgar
saat sabah sabır sabun saç sade saf sağ sağlık sahil sahne sakal sakin saksı salı salata salon sanat sandık sap sapan sarı saray sarım sargı sası satır savaş saz seçim sel selam semer sen sene sepet serçe sergi serin ses sevgi sevinç seyir sıcak sıfır sıkı sınav sınıf sır sıra sis sise sofra soğan soğuk sokak sol son sonra sopa soru sorun soy söz su sucuk sulu sunak susam süt süre sürü
şah şahin şair şal şalgam şans şapka şarkı şehir şeker şekil şemsiye şerit şey şiir şimdi şiş şişe şoför şu şubat
tabak tabure tahta takı takım takvim tam tane tarak tarla tarih tas tatlı tava tavan tavuk tavşan taş tat tava tay tekne tel telefon tencere tepe terazi tere terlik tez tilki tohum top toprak tor torba tost tuz tuzak tüy türkü tüfek tünel
uçak uçan uçurtma ufuk ulus umut un usta uyku uzak uzay uzun
üç ücret ülke ün üniforma üst üzüm üzgün
vadi vagon vakit var varlık vatan vazo ve veda vergi vezir vücut
yağ yağmur yaka yakın yakut yalı yalan yaprak yara yarar yarın yarış yasa yaş yatak yatay yavru yay yayla yaz yazı yel yelek yelken yem yemek yeni yer yeşil yıl yıldız yılan yine yol yorgan yön yuva yük yüksek yün yürek yüz yüzük
zaman zar zarf zayıf zehir zeka zemin zengin zeytin zil zincir zor zurna
akar akın alım alıç ana ara arak aras asır aşı ata atış ayran bakı baskı batak beri bina boyalı canavar çalı çiçekçi çırak dakika damat doktor ebru efe ekip elma elmas emlak erik esin esir etek eti etik fark firma gaye gelir gizem hamal hamam harman hasat haydut hırka ılık ıslak iblis ilan inat iskele kader kadeh kalkan kanal kapak karton katır kayık kayısı kazak kelek kervan keşif kilim kira kiriş köken köşk kule kumru kumsal kupa kural kuskus kütük laf lastik leylek lira makarna mantar mantı masum mevsim meydan mısra minare moda nane nakış nefes nimet orkide pala pancar papatya pardösü parti pasaport perşembe pusula reçel saçma salça sarmaşık sedir serap sırt silgi simit sincap sinek soba sucuk süpürge şahane şelale tabla tamir tanker tarçın tatil tavla tekir teyze tiyatro tokat torun turp tulum tüccar uğur ulak ustura vakıf yazar yazın yengeç yonca yosun zambak zeytin
ara ark arsa asil ayar baraj beyit biat bora cila çala çark dara darı dere ders dize ekran emre erim etaj fani faiz gala gece hasır hız hile ikna ilim ise kafa kale kalıp kani kare kasık kese kına kira kiri koca kolye kova kral lale lira mera mesai mide nasip nişan pamuk pas pide rüzgar sala sanı sarp sema sima tane tarz tela tere tire tuna ulak ünlü yara yine
anlat atlat sakla tara sar kas kes ser sıra rasat sarık kasır kaşar kazı kazık sızı rüya akrep kapı pak kapla karpuz kara kart karton tarak sakar arka ark karar kalas salak alas sala sal las ala alaka kalan kalın kanal kanat kan nar karnı kına
`;
    const BAD = new Set('kurş sise ız aras kiri las çaydan okuma almak ötmek gülme fis hali alas karnı sarım sası pamuklu gida tor çir ise ile salak iblis biat erim sanı rasat kalas akar kani kiri esin dara emre bina'.split(' '));
    const set = new Set(W.split(/\s+/).filter((w) => w.length >= 3 && w.length <= 8 && !BAD.has(w)));
    set.add('gıda');
    set.add('bina');
    root.TR_WORDS = [...set];
    if (typeof module !== 'undefined' && module.exports) module.exports = root.TR_WORDS;
})(typeof window !== 'undefined' ? window : globalThis);
