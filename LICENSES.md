# Üçüncü taraf lisansları

Uygulamayla birlikte dağıtılan (çalışma zamanı) bağımlılıklar:

| Paket      | Lisans | Kullanıldığı yer | Amaç                                 |
| ---------- | ------ | ---------------- | ------------------------------------ |
| react      | MIT    | app              | Arayüz                               |
| react-dom  | MIT    | app              | Arayüz                               |
| nanoid     | MIT    | core             | Kimlik üretimi                       |
| zod        | MIT    | io               | Dosya şeması doğrulama               |
| fflate     | MIT    | io, app          | `.kare` paketi (zip), PNG sıkıştırma |
| gifenc     | MIT    | app              | GIF dışa aktarma                     |
| mp4-muxer  | MIT    | app              | MP4 dışa aktarma (kapsayıcı)         |
| webm-muxer | MIT    | app              | WebM dışa aktarma (kapsayıcı)        |

Geliştirme araçları (TypeScript, Vite, Vitest, ESLint, Prettier) uygulamayla dağıtılmaz.
Video kodlama tarayıcının kendi WebCodecs kodlayıcılarıyla yapılır; ayrı bir kodek
kütüphanesi dağıtılmaz.
