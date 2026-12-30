import type { StationCategory } from "./types";

/**
 * All home-page photography in one place — swap a URL here to change a picture.
 * Every URL was verified to load cross-origin; components also hide a broken
 * image so the dark gradient behind it keeps the layout intact.
 */
export const HERO_IMAGE =
  "https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=1920&auto=format&fit=crop";

export const AUTH_IMAGE =
  "https://images.unsplash.com/photo-1511512578047-dfb367046420?q=80&w=1200&h=1600&auto=format&fit=crop";

export const FEATURE_IMAGE =
  "https://images.unsplash.com/photo-1511512578047-dfb367046420?q=80&w=1600&auto=format&fit=crop";

export const CATEGORY_IMAGES: Record<StationCategory, string> = {
  ps5: "https://25yearslatersite.com/wp-content/uploads/2026/10/image-286.jpg",
  xbox: "https://www.trustedreviews.com/wp-content/uploads/sites/54/2024/12/Xbox-Wireless-Controller-1024x576.png",
  pc: "https://i.pinimg.com/originals/aa/35/d3/aa35d3543e706447b6949f511e09768e.jpg",
  vr: "https://www.talkesport.com/wp-content/uploads/the-best-vr-games-for-2020_un24.jpg",
  racing: "https://www.virtu-alley.com/images/racing.jpg",
};
