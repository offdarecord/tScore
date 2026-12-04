/**
 * Blank cards' pictures for built-in card types that have one (presets/card-profiles/, #241),
 * built into the app as data URLs: a built-in type is read against its own blank card, as it
 * was when it was set up, wherever tScore is installed. (The regional card has none: it is
 * read against a blank drawn from its geometry.)
 */
const blanks = import.meta.glob<string>('../../../../../../presets/card-profiles/*.blank.png', {
  query: '?inline',
  import: 'default',
  eager: true,
});

/** The data URL of the picture a built-in profile names in `blank_image`, if tScore has it. */
export function builtInBlankUrl(name: string | undefined): string | undefined {
  if (!name) return undefined;
  const entry = Object.entries(blanks).find(([path]) => path.endsWith(`/${name}`));
  return entry?.[1];
}
