const rawIssuerDomain =
  process.env.CLERK_JWT_ISSUER_DOMAIN ||
  "https://live-porpoise-76.clerk.accounts.dev";

const clerkIssuerDomain = rawIssuerDomain.replace(/\/+$/, "");

export default {
  providers: [
    {
      domain: clerkIssuerDomain,
      applicationID: "convex",
    },
  ],
};
