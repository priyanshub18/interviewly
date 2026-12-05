"use client";

import { useEffect, useRef } from "react";
import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexReactClient, useConvexAuth, useMutation } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { api } from "../../../convex/_generated/api";

const convexUrl =
  process.env.NEXT_PUBLIC_CONVEX_URL || "https://placeholder.convex.cloud";

const convex = new ConvexReactClient(convexUrl);

/**
 * Automatically ensures the signed-in Clerk user exists in Convex's `users` table
 * even in local development where Clerk webhooks may not be configured.
 */
function UserSync() {
  const { userId } = useAuth();
  const { isAuthenticated } = useConvexAuth();
  const ensureCurrentUser = useMutation(api.users.ensureCurrentUser);
  const syncedUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !userId || syncedUserIdRef.current === userId) return;
    syncedUserIdRef.current = userId;

    ensureCurrentUser().catch((error) => {
      // Allow retry if the first attempt raced with token initialization
      syncedUserIdRef.current = null;
      console.warn("Unable to sync user profile with Convex:", error);
    });
  }, [isAuthenticated, userId, ensureCurrentUser]);

  return null;
}

function ConvexClerkProvider({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
    >
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <UserSync />
        {children}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}

export default ConvexClerkProvider;
