# Cep Ders İçerik Deposu

Bu klasör, uygulamanın gelecekteki soru/ders/deneme/güncel bilgi içeriğinin yapılandırılmış olarak
saklandığı yerdir. Faz 1 kapsamında yalnızca veri yapıları, şema dokümanları ve küçük taslak
örnekler bulunur; gerçek kapsamlı içerik üretimi sonraki fazlardadır.

## Klasör yapısı

| Klasör        | İçerik                                                                 |
| ------------- | ---------------------------------------------------------------------- |
| `curriculum/` | Ders ve konu ağacı (çalışma planı)                                     |
| `exams/`      | Sınav tanımları (yapı sürümü, süre, bölüm, puanlama)                   |
| `questions/`  | Çoktan seçmeli sorular (şema README + örnekler)                        |
| `mocks/`      | Tam deneme kayıtları (blueprint referanslı)                            |
| `current/`    | Güncel bilgiler: kurallar, aylık paketler ve şema fikstürleri          |
| `packages/`   | İçerik paketi manifestleri (core, mock-batch, current-pack, patch)     |
| `archive/`    | Silinmeyen, kullanımdan kaldırılan eski içerik                          |

## Kurallar

- JSON dosyaları üzerinde her değişiklikten sonra `npm run validate:content` çalıştırılmalıdır.
- Gerçek içerik (soru, deneme, güncel bilgi) yalnızca doğrulanmış bilgiyle üretilir; telifli
  içerik kopyalanmaz; güncel bilgiler tarih + kaynak zorunluluğuna tabidir (bkz. `current/README.md`).
- Eski içerik silinmez, `archive/` altına taşınır.
- `content/` içindeki hiçbir dosya uygulama çalışma zamanı tarafından henüz okunmaz; bu klasör
  Faz 1'de yalnızca veri altyapısıdır.
