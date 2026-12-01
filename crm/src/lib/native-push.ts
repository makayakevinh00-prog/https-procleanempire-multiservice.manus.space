/**
 * Notifications de l'application installée (iPhone) : l'abonnement est rangé dans la même table que les
 * abonnements du navigateur, sous la forme de l'adresse d'envoi d'Apple suivie du jeton du téléphone.
 */
export const APNS_PREFIX = "https://api.push.apple.com/3/device/";

/** Jeton d'appareil Apple : hexadécimal, 64 caractères ou plus. */
export const isApnsToken = (t: string) => /^[0-9a-f]{64,200}$/i.test(t);

export const apnsEndpoint = (deviceToken: string) => `${APNS_PREFIX}${deviceToken.toLowerCase()}`;

/** L'abonnement vient-il de l'application iPhone (et non d'un navigateur) ? */
export const isApnsEndpoint = (endpoint: string) => endpoint.startsWith(APNS_PREFIX) && isApnsToken(endpoint.slice(APNS_PREFIX.length));

export const apnsTokenOf = (endpoint: string) => endpoint.slice(APNS_PREFIX.length);
