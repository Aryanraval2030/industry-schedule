import { useState } from 'react';
import { Hand } from 'lucide-react';
import { toast } from 'sonner';
import { participantService } from '../../services/participantService.js';

export const HandRaiseButton = ({ meetingId, isHandRaised, onStateChange }) => {
  const [loading, setLoading] = useState(false);

  const handleToggle = async () => {
    setLoading(true);
    try {
      if (isHandRaised) {
        await participantService.lowerHand(meetingId);
        onStateChange?.(false);
      } else {
        await participantService.raiseHand(meetingId);
        onStateChange?.(true);
      }
    } catch (err) {
      toast.error(err.message || 'Unable to update hand raise status');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={loading}
      title={isHandRaised ? 'Lower hand' : 'Raise hand'}
      className={`flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium transition ${
        isHandRaised
          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
          : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
      }`}
    >
      <Hand className="h-4 w-4" />
      <span className="hidden md:inline">{isHandRaised ? 'Lower Hand' : 'Raise Hand'}</span>
    </button>
  );
};

export default HandRaiseButton;
