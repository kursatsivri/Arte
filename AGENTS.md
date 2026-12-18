# arte.7 web sitesi: temel kurallar

Bu dosya projedeki tasarım ve kod işlerinin temel kuralıdır. Bu kurallara uymayan bir karar ancak ekip açıkça isterse alınır.

Marka adı her yerde **arte.7** diye, küçük harfle, noktalı ve 7'li yazılır.

## Renk paleti

Yalnızca bu dört renk kullanılır. Turuncu ve mor yoktur.

| Token | Renk | Kullanım |
|---|---|---|
| `--color-primary` | `#120A8F` | Ana renk: koyu mavi. Zemin, butonlar, vurgular |
| `--color-ink` | `#0E0C24` | En koyu ton: ikincil zemin, kartlar, metin (açık zeminde) |
| `--color-paper` | `#F7F6F2` | Kırık beyaz: metin (koyu zeminde), açık zemin |
| `--color-accent` | `#3D5AFE` | Elektrik mavisi: yalnızca küçük vurgular. Hover, aktif durum, ince çizgi, ışık parlaması, buton zemini |

- Ara tonlar gerekirse yeni renk eklenmez. Bu dört rengin opaklığı değiştirilir, örneğin `rgb(247 246 242 / 0.7)` ile ikincil metin yazılır.
- Elektrik mavisi büyük alanlarda ve metin rengi olarak kullanılmaz: koyu mavi zeminde kontrastı yetmez. Üzerine kırık beyaz metin yazılabilir (4.7:1).
- Hissiyat güven verici olmalı: koyu mavi bir arayüz.
- Erişilebilirlik: metin ile zemin arasındaki kontrast en az WCAG AA (normal metinde 4.5:1) olmalı. Hover, focus, active ve disabled durumları her etkileşimli öğede görünür olmalı.

## Tipografi

- Font: **Inter**. Sitedeki bütün metinler Inter ile yazılır.
- Tek istisna, vurgu fontu **TAN Meringue** (`assets/fonts/tan-meringue.ttf`): yalnızca hero başlığındaki vurgu kelimelerinde ("Yeni Çağ.") kullanılır.
- Başlıklar kalın (600 ve 700), gövde metni normal (400).
- Örnek hiyerarşi: büyük başlık "Dijital Tasarımda Yeni Çağ.", alt başlık "Yapay Zekâ ile Yeni Video Tasarımları", küçük etiket ve not metni.
- `arte.7` yazı logosu bir font değil, görseldir. Logo dosyası olarak kullanılır.

## Yerleşim

- **4 px grid sistemi.** Bütün boşluklar, ölçüler, köşe yuvarlaklıkları ve hizalamalar 4'ün katı olur (4, 8, 12, 16, 24, 32, 48, 64...).
- 4'ün katı olmayan değer (örneğin 10px, 15px, 18px) kullanılmaz.

## Dil

- Arayüz metinleri Türkçe, sade ve açık olur.
- Gizlilik ve veri konularında açık bir dil kullanılır. Form, çerez ya da iletişim alanında hangi verinin neden toplandığı net biçimde yazılır.

## Varlıklar

- Logolar `arte items/` klasöründedir: `logobeyaz.png` (imza işareti), `arte.7logotype copy.png` (yazı logosu), `ARTE.7 REELS LOGO.png` (3D krom imza).
- Sosyal medya görselleri proje kök klasöründedir. Sitede kullanılmadan önce web için küçültülür ve sıkıştırılır.
