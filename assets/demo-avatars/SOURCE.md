# Демо-аватары

Эти фото используются только для локальных демо-аккаунтов (`npm run seed`), чтобы афиша выглядела живее и была ближе к тому, что загружают обычные пользователи. Это не фотографии реальных организаторов «Соберёмся».

Исходники — портреты-заглушки с [Random User Generator](https://randomuser.me/), приведены к квадрату 512×512 WebP без метаданных:

- `admin.webp` — https://randomuser.me/api/portraits/men/30.jpg
- `anna.webp` — https://randomuser.me/api/portraits/women/19.jpg
- `boris.webp` — https://randomuser.me/api/portraits/men/22.jpg
- `bot-marina.webp` — https://randomuser.me/api/portraits/women/24.jpg
- `bot-sofya.webp` — https://randomuser.me/api/portraits/women/17.jpg
- `bot-nika.webp` — https://randomuser.me/api/portraits/women/90.jpg
- `bot-dasha.webp` — https://randomuser.me/api/portraits/women/93.jpg
- `bot-kirill.webp` — https://randomuser.me/api/portraits/men/38.jpg
- `bot-artem.webp` — https://randomuser.me/api/portraits/men/19.jpg
- `bot-lev.webp` — https://randomuser.me/api/portraits/men/24.jpg
- `bot-grisha.webp` — https://randomuser.me/api/portraits/men/53.jpg

Перед публичным запуском замените демо-аккаунты и их фото на реальных организаторов с их согласием. Пользователи загружают свои фото через профиль — они хранятся в `data/uploads/avatars/` (или `UPLOAD_DIR`) и раздаются через `/api/avatar-image/[filename]`.
