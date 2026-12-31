import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set.`);
  }
  return value;
}

/** How the CMS knows the portal. */
export const CLIENT_ID = "portal";

/** Where the CMS sends people back. It accepts only this address. */
export const signedInUrl = () => new URL("/signed-in", config.portalPublicUrl).href;

// Read when they are needed, because a build has none of them.
export const config = {
  get engineUrl() {
    return required("ENGINE_URL");
  },
  get keyId() {
    return process.env.PORTAL_KEY_ID || "portal";
  },
  get secret() {
    return required("PORTAL_SECRET");
  },
  get oauthSecret() {
    return required("PORTAL_OAUTH_SECRET");
  },
  get cmsUrl() {
    return required("CMS_URL");
  },
  get cmsPublicUrl() {
    return required("CMS_PUBLIC_URL");
  },
  get portalPublicUrl() {
    return required("PORTAL_PUBLIC_URL");
  },
};
