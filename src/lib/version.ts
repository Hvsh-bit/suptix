import packageJson from "../../package.json";

export const APP_NAME = "SUPTIX" as const;
export const APP_VERSION = packageJson.version;
export const APP_RELEASE_TAG = `v${APP_VERSION}` as const;
