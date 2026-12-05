"use server";

import { currentUser } from "@clerk/nextjs/server";
import { StreamClient } from "@stream-io/node-sdk";

export const streamTokenProvider = async () => {
  const user = await currentUser();

  if (!user) throw new Error("User not authenticated");

  const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY;
  const apiSecret =
    process.env.STREAM_SECRET_KEY || process.env.STREAM_API_SECRET;

  if (!apiKey || !apiSecret) {
    throw new Error(
      "Stream Video is not configured. Set NEXT_PUBLIC_STREAM_API_KEY and STREAM_SECRET_KEY.",
    );
  }

  const streamClient = new StreamClient(apiKey, apiSecret);
  return streamClient.generateUserToken({ user_id: user.id });
};
