import books from './rulebooks.json';

export const RULEBOOKS = books;

export function rulebookPath(slug: string) {
  return `/rulebooks/${slug}.pdf`;
}

export function rulebookForGamePath(path: string) {
  const match = /^\/games\/([a-z0-9-]+)\/?$/.exec(path);
  const slug = match?.[1] === 'quintsee' ? 'five-dice' : match?.[1];
  return RULEBOOKS.find(book => book.slug === slug);
}
