import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Соберёмся — живые встречи и события",
    short_name: "Соберёмся",
    description:
      "Найдите компанию для прогулки, настолок, спорта или творчества — или соберите свою встречу.",
    lang: "ru",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f8fa",
    theme_color: "#f7f8fa",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
