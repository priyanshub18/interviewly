import { useCall, useCallStateHooks } from "@stream-io/video-react-sdk";
import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { api } from "../../../../../convex/_generated/api";
import { Button } from "../../../../components/ui/button";
import toast from "react-hot-toast";

function EndCallButton() {
  const call = useCall();
  const router = useRouter();
  const { useLocalParticipant } = useCallStateHooks();
  const localParticipant = useLocalParticipant();

  const updateInterviewStatus = useMutation(
    api.interviews.updateInterviewStatus,
  );
  const saveInterviewNotes = useMutation(api.interviewNotes.saveInterviewNotes);

  const interview = useQuery(api.interviews.getInterviewByStreamCallId, {
    streamCallId: call?.id || "",
  });

  if (!call || !interview) return null;

  const isMeetingOwner = localParticipant?.userId === call.state.createdBy?.id;

  if (!isMeetingOwner) return null;

  const endCall = async () => {
    try {
      // Flush any locally saved interviewer notes to Convex before leaving
      try {
        const raw = localStorage.getItem(
          `interviewly_interviewer_notes_${call.id}`,
        );
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            await saveInterviewNotes({
              streamCallId: call.id,
              notes: parsed,
              elapsedTime: 0,
            });
          }
        }
      } catch (noteErr) {
        console.warn("Could not flush local notes on call end:", noteErr);
      }

      await call.endCall();

      await updateInterviewStatus({
        id: interview._id,
        status: "completed",
      });

      toast.success("Meeting ended — opening Code & Notes review");
      router.push(`/dashboard/review/${call.id}`);
    } catch (error) {
      toast.error("Failed to end meeting");
    }
  };

  return (
    <Button variant={"destructive"} onClick={endCall}>
      End Meeting
    </Button>
  );
}
export default EndCallButton;
