export type TwelveAIMode = "test" | "live";

type TwelveAIEnvironment = {
  mode?: string;
  secretKey?: string;
  publicKey?: string;
  webhookSecret?: string;
  nodeEnv?: string;
  appUrl: URL | null;
};

export function resolveTwelveAIMode(environment: TwelveAIEnvironment): TwelveAIMode | null {
  const { mode, secretKey, publicKey, webhookSecret, nodeEnv, appUrl } = environment;
  const publicKeyMatchesMode = !publicKey || (
    mode === "test"
      ? publicKey.startsWith("tw_pub_test_")
      : publicKey.startsWith("tw_pub_live_")
  );

  if (mode === "test" && secretKey?.startsWith("tw_test_") && publicKeyMatchesMode) {
    return "test";
  }

  if (
    mode === "live" &&
    nodeEnv === "production" &&
    secretKey?.startsWith("tw_live_") &&
    webhookSecret?.trim() &&
    appUrl?.protocol === "https:" &&
    publicKeyMatchesMode
  ) {
    return "live";
  }

  return null;
}
