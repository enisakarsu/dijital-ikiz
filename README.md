# Dijital İkiz — Yönetici Görüşmesi (PWA)

AkademiQ "GMY Dijital İkiz" metodolojisini bir **sohbet tabanlı PWA**'ya dönüştüren proje.
Yöneticiye 7 bölümlük yapılandırılmış soruları sorar, yanıtlardan adım adım bir
**Yönetici Çalışma Profili** oluşturur ve onaya sunar.

> İlham: [`karpathy/llm-council`](https://github.com/karpathy/llm-council) (conversation + streaming + storage kalıbı).
> Tasarım: [`ui-ux-pro-max-skill`](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) — "Trust & Authority" design system (Navy + Altın, WCAG AAA hedefi).

## Durum (Aşama 1 — tamamlandı)

- [x] Araştırma (llm-council mimarisi + ui-ux-pro-max design system)
- [x] Responsive sohbet arayüzü (375 / 768 / 1024 / 1440)
- [x] PWA: `manifest.webmanifest`, `sw.js`, ikonlar (offline-first)
- [x] 7 bölüm + döküman sorularının birebir gömülmesi
- [x] Açık/koyu tema, `localStorage` ile devam, profil özeti + JSON export
- [ ] **Aşama 2:** Cloudflare Worker backend (LLM ile dinamik takip soruları)
- [ ] **Aşama 3:** Profil kalıcılığı (D1/KV) + yönetici onay akışı

## Klasör yapısı

```
web/
├── index.html              # Uygulama kabuğu
├── styles.css              # Trust & Authority design system
├── app.js                  # Görüşme akışı + soru bankası (7 bölüm)
├── manifest.webmanifest    # PWA manifest
├── sw.js                   # Service worker (offline-first)
└── icons/                  # PWA ikonları (192 / 512 / maskable)
docs/                       # Kaynak metodoloji PDF'leri
```

## Yerel çalıştırma

```bash
cd web
python3 -m http.server 4318
# http://localhost:4318
```

> Dev notu: Service worker dosyaları cache'ler. Değişiklik sonrası
> DevTools → Application → Service Workers → "Unregister" + hard reload.

## Aşama 2 için hazır kanca

`web/app.js` içindeki `config.endpoint` boş bırakıldı. Cloudflare Worker
dağıtıldığında bu adres doldurulup her cevap Worker'a gönderilerek
LLM tabanlı dinamik takip soruları üretilebilir (metodolojideki
"yanıta göre derinleşen görüşme" davranışı).

## Lisans

Dahili AkademiQ projesi.
