/**
 * Gourmand's own profile pictures: food characters people can pick instead of their Google photo.
 * Nobody can upload a picture. The names are what `profiles.avatar_choice` stores, and must match
 * the list in the database (migration 20261215010000_avatar_choice). The art is in assets/avatars/.
 */
export const AVATAR_CHOICES = [
  { id: 'tomato', label: 'Tomato', source: require('../../assets/avatars/tomato.svg') },
  { id: 'dumpling', label: 'Dumpling', source: require('../../assets/avatars/dumpling.svg') },
  { id: 'avocado', label: 'Avocado', source: require('../../assets/avatars/avocado.svg') },
  { id: 'onigiri', label: 'Onigiri', source: require('../../assets/avatars/onigiri.svg') },
  { id: 'egg', label: 'Fried egg', source: require('../../assets/avatars/egg.svg') },
  { id: 'pizza', label: 'Pizza', source: require('../../assets/avatars/pizza.svg') },
  { id: 'mushroom', label: 'Mushroom', source: require('../../assets/avatars/mushroom.svg') },
  { id: 'boba', label: 'Bubble tea', source: require('../../assets/avatars/boba.svg') },
] as const;

export type AvatarChoice = (typeof AVATAR_CHOICES)[number]['id'];

/** The picture for a stored `avatar_choice`; undefined for null or a name this app doesn't know. */
export function findAvatarChoice(id: string | null | undefined) {
  return AVATAR_CHOICES.find((choice) => choice.id === id);
}
