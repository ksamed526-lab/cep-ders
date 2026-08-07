# Soru Veri Modeli

Her soru dosyası (`.json`) tek bir dizi (`array`) soru nesnesi içerir. Dosya adı içerik paketini
veya kümeyi yansıtır (örn. `kpss-ortaogretim.samples.json`). Faz 1'de yalnızca özgün TASLAK
örnekler bulunur; mevcut kart sistemindeki kartlar otomatik olarak soruya dönüştürülmez
(yanlış seçenek tahmini yapılmaz).

## Alanlar

| Alan              | Zorunlu | Açıklama                                                                  |
| ----------------- | ------- | ------------------------------------------------------------------------- |
| `id`              | evet    | Küresel benzersiz kimlik (örn. `q-kpss-tr-0001`)                          |
| `version`         | evet    | Soru içerik sürümü (tamsayı; düzeltmelerde 1 artar)                       |
| `examId`          | evet    | `content/exams/` içindeki sınav kimliği                                    |
| `sectionId`       | evet    | Bölüm kimliği (`general-ability` / `general-culture`)                     |
| `subjectId`       | evet    | `content/curriculum/` içindeki ders kimliği                               |
| `topicId`         | evet    | İlgili dersin alt konu kimliği                                             |
| `type`            | evet    | `single-choice` (Faz 1'de tek tip)                                        |
| `prompt`          | evet    | Soru kökü; boş olamaz, özgün olmalıdır                                    |
| `options`         | evet    | Tam 5 seçenek; her seçenek sabit `id` (A–E) ve `text` içerir              |
| `correctOptionId` | evet    | Seçeneklerden biri olmalıdır                                              |
| `explanation`     | evet    | Doğru cevabı gerekçelendiren açıklama; boş olamaz                         |
| `difficulty`      | evet    | `easy` / `medium` / `hard`                                                |
| `tags`            | hayır   | Serbest etiket dizisi (örn. `["taslak","deneme"]`)                        |
| `source`          | koşullu | Yayınlanmış (`published`) sorularda zorunlu; bkz. alt şema                 |
| `status`          | evet    | `draft` / `review` / `published` / `archived` / `corrected`               |
| `createdAt`       | evet    | ISO tarihi (örn. `2026-08-06`)                                            |
| `updatedAt`       | evet    | Son değişiklik tarihi                                                     |

## source alt şeması

```json
{
  "institution": "ÖSYM",
  "title": "Kitapçık/oturum adı",
  "url": "https://...",
  "publishedAt": "2024-...",
  "accessedAt": "2026-08-06"
}
```

- `published` durumundaki sorularda `source` nesnesi zorunludur ve `institution` boş olamaz.
- `url` doğrulanmışsa eklenir; doğrulanmamışsa boş bırakılır.

## Güncel bilgiler ek alanları

`subjectId: "guncel-bilgiler"` olan sorularda aşağıdakiler zorunludur:

| Alan           | Açıklama                                                          |
| -------------- | ----------------------------------------------------------------- |
| `factDate`     | Bilginin geçerli olduğu olay/veri tarihi                           |
| `validFrom`    | Bilginin kullanıma açıldığı tarih                                  |
| `validUntil`   | Bilginin geçerlilik sonu (sonrasında aktif testlerde kullanılmaz)  |
| `reviewBy`     | Kontrol edilmesi gereken tarih/aralık                              |
| `currentStatus`| `active` / `expired` / `review` / `fixture`                        |

Kurallar için bkz. `../current/README.md`. Gerçek güncel bilgi yalnızca tarih + kaynak
doğrulamasıyla eklenir; şema göstermek amacıyla `currentStatus: "fixture"` kullanılabilir.

## Durumlar

`draft` → `review` → `published` → (`corrected` | `archived`)

## Doğrulama

Soru dosyası değişikliklerinden sonra kök dizinde `npm run validate:content` çalıştırılır.
