// A standalone demo is the default; connecting a server is an explicit choice.
export const LOCAL_DATA_MODE = process.env.NEXT_PUBLIC_DATA_MODE !== "api";
// A production server rejects the published demo passwords, so do not offer them there.
export const SHOW_DEMO_LOGIN = LOCAL_DATA_MODE || process.env.NODE_ENV !== "production";
