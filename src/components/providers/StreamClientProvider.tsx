"use client";

import { ReactNode, useEffect, useState } from "react";
import { StreamVideoClient, StreamVideo } from "@stream-io/video-react-sdk";
import { useUser } from "@clerk/nextjs";
import { streamTokenProvider } from "../../actions/stream.actions";

const StreamVideoProvider = ({ children }: { children: ReactNode }) => {
  const [streamVideoClient, setStreamVideoClient] =
    useState<StreamVideoClient | null>(null);
  const { user, isLoaded } = useUser();

  useEffect(() => {
    const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY;
    if (!isLoaded || !user || !apiKey) {
      setStreamVideoClient(null);
      return;
    }

    const displayName =
      [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
      user.username ||
      user.id;

    const client = new StreamVideoClient({
      apiKey,
      user: {
        id: user.id,
        name: displayName,
        image: user.imageUrl,
      },
      tokenProvider: streamTokenProvider,
    });

    setStreamVideoClient(client);

    return () => {
      client.disconnectUser().catch(() => {});
    };
  }, [user, isLoaded]);

  // Render children even while Stream initializes (or when Stream isn't configured),
  // so non-video routes like quizzes, flashcards, study plans, and jobs never hang.
  if (!streamVideoClient) {
    return <>{children}</>;
  }

  return <StreamVideo client={streamVideoClient}>{children}</StreamVideo>;
};

export default StreamVideoProvider;
