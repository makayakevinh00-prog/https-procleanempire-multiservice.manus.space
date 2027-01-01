/** Photos protégées du site. PCE n'en a pas besoin ; PCE Gestion les lit avec le compte connecté (photo.gestion.tsx). */
export const estPhoto = (_src: string) => false;
export const Photo: (p: { src: string; alt?: string; style?: any; fit?: any }) => any = () => null;
