const free = ['Circuit Raccoon', 'Library Owl', 'Coral Fox', 'Cleo', 'Bolt', 'Sunny Retriever', 'Mushroom Frog', 'Rio', 'Midnight Cat', 'Lilac Axolotl'];
const emblems = ['Lapis Crown', 'Clockwork Beetle', 'Amber Phoenix', 'Lunar Moth', 'Briar Rose', 'Celestial Compass', 'Emerald Dragon', 'Tidekeeper Crest', 'Garnet Pomegranate', 'Solar Lion'];
const portraits = ['The Astronomer', 'Winter Wolf', 'Copper Navigator', 'Autumn Watcher', 'Ivory Fencer', 'Velvet Jester', 'Masquerade Fox', 'Lilac Gardener', 'Court Greyhound', 'Golden Messenger'];

export type ProfileArtAvatar = `profile-art-${ProfileArtKind}-${number}`;
export type ProfileArtKind = 'free' | 'emblems' | 'portraits';
const names = { free, emblems, portraits };

export const PROFILE_ART = (Object.keys(names) as ProfileArtKind[]).flatMap(kind =>
  names[kind].map((name, index) => ({
    id: `profile-art-${kind}-${index + 1}` as ProfileArtAvatar,
    name,
    kind,
    price: kind === 'free' ? 0 : kind === 'emblems' ? 125 : 175,
  })),
);
export const COLLECTIBLE_PROFILE_ART = PROFILE_ART.filter(art => art.price > 0);
export const profileArt = (id: unknown) => PROFILE_ART.find(art => art.id === id);
export const profileArtImage = (id: string) => `/profile-art/${id}.avif`;
