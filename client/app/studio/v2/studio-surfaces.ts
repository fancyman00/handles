export const SURFACE_MAPS = {
  oak: "/materials/studio/oak.webp",
  walnut: "/materials/studio/walnut.webp",
  marble: "/materials/studio/marble.webp",
};

export type Surface = {
  id: string;
  ru: string;
  en: string;
  color: string;
  family: "wood" | "paint" | "stone";
  swatch: string;
  grain?: keyof typeof SURFACE_MAPS;
};

function wood(
  id: string,
  ru: string,
  en: string,
  color: string,
  grain: "oak" | "walnut" = "oak",
): Surface {
  return {
    id,
    ru,
    en,
    color,
    family: "wood",
    grain,
    swatch: `url(${SURFACE_MAPS[grain]}) center / 230% auto ${color}`,
  };
}

function paint(id: string, ru: string, en: string, color: string): Surface {
  return {
    id,
    ru,
    en,
    color,
    family: "paint",
    swatch: `linear-gradient(145deg, #fff2, transparent 50%, #0001), ${color}`,
  };
}

function stone(id: string, ru: string, en: string, color: string): Surface {
  return {
    id,
    ru,
    en,
    color,
    family: "stone",
    grain: "marble",
    swatch: `url(${SURFACE_MAPS.marble}) center / cover ${color}`,
  };
}

export const SURFACES: Surface[] = [
  wood("oak", "Натуральный дуб", "Natural oak", "#b9916a"),
  wood("ash", "Светлый ясень", "Light ash", "#dfcbb1", "walnut"),
  wood("maple", "Медовый клён", "Honey maple", "#cf9c64"),
  wood("walnut", "Американский орех", "American walnut", "#78523f", "walnut"),
  wood("smoked", "Дымчатый дуб", "Smoked oak", "#655040"),
  wood("ebony", "Эбен", "Ebony", "#322d29", "walnut"),
  paint("ivory", "Слоновая кость", "Ivory", "#efeadd"),
  paint("linen", "Лён", "Linen", "#cabca9"),
  paint("pebble", "Галька", "Pebble", "#a9a9a2"),
  paint("graphite", "Графит", "Graphite", "#3b3e40"),
  paint("sage", "Шалфей", "Sage", "#93a08a"),
  paint("pine", "Хвоя", "Pine", "#304e44"),
  paint("navy", "Чернильный", "Ink blue", "#33465b"),
  paint("clay", "Терракота", "Terracotta", "#ad664e"),
  stone("carrara", "Каррара", "Carrara", "#e7e5df"),
  stone("limestone", "Известняк", "Limestone", "#c5b29b"),
];
