# Демо-аватары

Эти фото используются только для локальных демо-аккаунтов (`npm run seed`), чтобы афиша выглядела живее и была ближе к тому, что загружают обычные пользователи. Это не фотографии реальных организаторов «Соберёмся».

Исходники — портреты-заглушки с [Random User Generator](https://randomuser.me/), приведены к квадрату 512×512 WebP без метаданных:

- `anna.webp` — https://randomuser.me/api/portraits/women/19.jpg
- `boris.webp` — https://randomuser.me/api/portraits/men/22.jpg
- `carol.webp` — https://randomuser.me/api/portraits/women/59.jpg
- `dmitry.webp` — https://randomuser.me/api/portraits/men/46.jpg
- `admin.webp` — https://randomuser.me/api/portraits/men/30.jpg

Перед публичным запуском замените демо-аккаунты и их фото на реальных организаторов с их согласием. Пользователи загружают свои фото через профиль — они хранятся в `data/uploads/avatars/` (или `UPLOAD_DIR`) и раздаются через `/api/avatar-image/[filename]`.
