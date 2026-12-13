import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "it.festivalcreattivita.app",
  appName: "Festival Creattività",
  webDir: "dist",
  backgroundColor: "#FFF8E7",
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: "always",
  },
};

export default config;
