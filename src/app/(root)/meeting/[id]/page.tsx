"use client";

import LoaderUI from "@/components/LoaderUI";
import MeetingRoom from "../_components/MeetingRoom";
import MeetingSetup from "../_components/MeetingSetup";
import useGetCallById from "../../../../hooks/useGetCallById";
import { useUser } from "@clerk/nextjs";
import { StreamCall, StreamTheme } from "@stream-io/video-react-sdk";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../../../../convex/_generated/api";

function MeetingPage() {
  const { id } = useParams();
  const { isLoaded } = useUser();
  const { call, isCallLoading } = useGetCallById(id);
  const streamCallId = Array.isArray(id) ? id[0] : (id as string);

  const codeIds = useQuery(
    api.interviews.getCodesIdByStreamCallId,
    streamCallId ? { streamCallId } : "skip",
  );

  const fetchedQuestions = useQuery(
    api.questions.getQuestionsById,
    codeIds && codeIds.length > 0 ? { ids: codeIds } : "skip",
  );

  // Explicit [] when interview has no coding questions assigned
  const questions =
    codeIds && codeIds.length === 0 ? [] : (fetchedQuestions ?? []);

  const [isSetupComplete, setIsSetupComplete] = useState(false);

  if (!isLoaded || isCallLoading) return <LoaderUI />;

  if (!call) {
    return (
      <div className="h-screen flex items-center justify-center">
        <p className="text-2xl font-semibold">Meeting not found</p>
      </div>
    );
  }

  return (
    <StreamCall call={call}>
      <StreamTheme>
        {!isSetupComplete ? (
          <MeetingSetup onSetupComplete={() => setIsSetupComplete(true)} />
        ) : (
          <MeetingRoom questions={questions} streamCallId={streamCallId} />
        )}
      </StreamTheme>
    </StreamCall>
  );
}
export default MeetingPage;
