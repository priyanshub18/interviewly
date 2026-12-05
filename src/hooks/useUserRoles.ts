import { useUser } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

export const useUserRoles = () => {
  const { user, isLoaded } = useUser();
  const userData = useQuery(
    api.users.getUserByClerkId,
    isLoaded && user?.id ? { clerkId: user.id } : "skip",
  );

  const isLoading = !isLoaded || (Boolean(user?.id) && userData === undefined);

  return {
    isLoading,
    isInterviewer: userData?.role === "interviewer",
    isCandidate: userData?.role === "candidate",
    role: userData?.role ?? null,
  };
};
