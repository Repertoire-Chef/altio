/* Sky and cloud images from design/images (DESIGN.md §2 Imagery). */
export const skies = {
  day: require('@/assets/images/sky/sky-day.jpg'),
  aura: require('@/assets/images/sky/sky-aura.jpg'),
  night: require('@/assets/images/sky/sky-night.jpg'),
  dusk: require('@/assets/images/sky/sky-dusk.jpg'),
  field: require('@/assets/images/sky/sky-field.jpg'),
} as const;

export const clouds = {
  left: require('@/assets/images/sky/cloud-left.png'),
  right: require('@/assets/images/sky/cloud-right.png'),
  stormLeft: require('@/assets/images/sky/storm-left.png'),
  stormRight: require('@/assets/images/sky/storm-right.png'),
} as const;

export type SkyName = keyof typeof skies;
