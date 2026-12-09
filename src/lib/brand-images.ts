/**
 * House photography for the storefront (product photos come from the
 * admin). Unbranded photos from Unsplash, free to use under the Unsplash
 * License, saved in public/house so pages don't depend on Unsplash being
 * fast. Replace the files with your own shoots, keeping the names.
 */
export const BRAND_IMAGES = {
  /** Unlabelled red glass bottle on a deep red ground: the hero. */
  velvetBottle: '/house/velvet-bottle.jpg',
  /** Shadow of a bottle on a warm plaster wall. */
  heroShadow: '/house/hero-shadow.jpg',
  /** Unlabelled bottle on pale stones. */
  paleStones: '/house/pale-stones.jpg',
  /** Bottle on its side by a rock. */
  stoneStill: '/house/stone-still.jpg',
  /** Apothecary jars of dried herbs and spices. */
  apothecary: '/house/apothecary.jpg',
  /** Clear bottle on soft white fur. */
  clearSoft: '/house/clear-soft.jpg',
} as const;
