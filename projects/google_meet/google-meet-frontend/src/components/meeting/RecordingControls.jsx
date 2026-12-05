import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Radio, Square, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { recordingService } from '../../services/recordingService.js';
import { formatDateTime, formatDuration, formatFileSize } from '../../utils/formatDate.js';

export const RecordingControls = ({
  meetingId,
  localStream,
  screenStream,
  remoteStreams,
  recordings,
  currentUserId,
  isHost,
  onRecordingsRefresh,
  onRecordingActiveChange,
  onClose
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const compositorRef = useRef(null);
  const timerRef = useRef(null);

  const cleanupCompositor = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const comp = compositorRef.current;
    if (comp) {
      if (comp.drawInterval) clearInterval(comp.drawInterval);
      comp.videoElements.forEach((v) => {
        v.srcObject = null;
      });
      comp.audioContext?.close().catch(() => {});
      comp.outputStream?.getTracks().forEach((t) => t.stop());
      compositorRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupCompositor();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [cleanupCompositor, previewUrl]);

  const buildComposedStream = () => {
    const streams = [];
    if (screenStream && screenStream.getVideoTracks().length > 0) {
      streams.push({ label: 'Screen Share', stream: screenStream });
    } else if (localStream) {
      streams.push({ label: 'You', stream: localStream });
    }

    Object.values(remoteStreams || {}).forEach((entry) => {
      if (entry?.stream) {
        streams.push({ label: 'Remote', stream: entry.stream });
      }
    });

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const audioContext = AudioCtx ? new AudioCtx() : null;
    const destination = audioContext ? audioContext.createMediaStreamDestination() : null;

    if (audioContext && destination) {
      const allAudioSources = [localStream, ...Object.values(remoteStreams || {}).map((r) => r.stream)].filter(
        Boolean
      );
      allAudioSources.forEach((stream) => {
        if (stream.getAudioTracks().length > 0) {
          try {
            const source = audioContext.createMediaStreamSource(stream);
            source.connect(destination);
          } catch {
            // Ignore streams without playable audio
          }
        }
      });
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');

    const videoElements = streams.map(({ stream }) => {
      const vid = document.createElement('video');
      vid.srcObject = stream;
      vid.muted = true;
      vid.playsInline = true;
      vid.play().catch(() => {});
      return vid;
    });

    const drawFrame = () => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const count = videoElements.length;
      if (count === 0) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('MeetSpace Audio Recording', canvas.width / 2, canvas.height / 2);
        return;
      }

      const cols = count === 1 ? 1 : count <= 4 ? 2 : 3;
      const rows = Math.ceil(count / cols);
      const cellW = canvas.width / cols;
      const cellH = canvas.height / rows;

      videoElements.forEach((vid, index) => {
        const col = index % cols;
        const row = Math.floor(index / cols);
        const x = col * cellW;
        const y = row * cellH;
        if (vid.readyState >= 2) {
          ctx.drawImage(vid, x + 4, y + 4, cellW - 8, cellH - 8);
        } else {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(x + 4, y + 4, cellW - 8, cellH - 8);
        }
      });
    };

    const drawInterval = setInterval(drawFrame, 1000 / 15);
    const videoStream = canvas.captureStream(15);
    const mixedTracks = [
      ...videoStream.getVideoTracks(),
      ...(destination ? destination.stream.getAudioTracks() : [])
    ];
    const outputStream = new MediaStream(mixedTracks);

    compositorRef.current = {
      audioContext,
      videoElements,
      drawInterval,
      outputStream
    };

    return outputStream;
  };

  const handleStartRecording = async () => {
    setBusy(true);
    try {
      const startRes = await recordingService.startRecording(meetingId);
      const sessionId = startRes.data?.recording?._id;
      if (!sessionId) throw new Error('Failed to obtain recording session ID');

      const composedStream = buildComposedStream();
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : 'video/webm';

      const recorder = new MediaRecorder(composedStream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        setRecordedBlob(blob);
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(URL.createObjectURL(blob));
        cleanupCompositor();
      };

      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setActiveSessionId(sessionId);
      setRecordedBlob(null);
      setElapsedSeconds(0);
      setIsRecording(true);
      onRecordingActiveChange?.(true);

      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);

      await onRecordingsRefresh?.();
      toast.success('Recording started');
    } catch (err) {
      cleanupCompositor();
      toast.error(err.message || 'Unable to start recording');
    } finally {
      setBusy(false);
    }
  };

  const handleStopRecording = async () => {
    setBusy(true);
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (activeSessionId) {
        await recordingService.stopRecording(activeSessionId);
      }
      setIsRecording(false);
      onRecordingActiveChange?.(false);
      await onRecordingsRefresh?.();
      toast.success('Recording stopped. You can preview and upload it now.');
    } catch (err) {
      toast.error(err.message || 'Failed to stop recording session');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadRecording = async () => {
    if (!recordedBlob || !activeSessionId) return;
    setUploading(true);
    try {
      await recordingService.uploadRecording(
        activeSessionId,
        recordedBlob,
        `meetspace-${meetingId}-${Date.now()}.webm`
      );
      setRecordedBlob(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl('');
      }
      setActiveSessionId(null);
      await onRecordingsRefresh?.();
      toast.success('Recording uploaded to server');
    } catch (err) {
      toast.error(err.message || 'Failed to upload recording');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (rec) => {
    try {
      await recordingService.downloadRecording(rec._id, rec.originalName || `${rec._id}.webm`);
    } catch (err) {
      toast.error(err.message || 'Failed to download recording');
    }
  };

  const handleDelete = async (rec) => {
    try {
      await recordingService.deleteRecording(rec._id);
      await onRecordingsRefresh?.();
      toast.success('Recording deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete recording');
    }
  };

  return (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
        <h2 className="text-sm font-semibold">Meeting Recordings</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-3 border-b border-slate-800 p-4">
        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <div className="flex items-center gap-2.5">
            <Radio className={`h-4 w-4 ${isRecording ? 'animate-pulse text-rose-500' : 'text-slate-400'}`} />
            <div>
              <p className="text-xs font-semibold text-white">
                {isRecording ? 'Recording in progress' : 'Ready to record'}
              </p>
              <p className="text-[11px] text-slate-400">
                {isRecording ? `Elapsed: ${formatDuration(elapsedSeconds)}` : 'Captures mixed audio & video'}
              </p>
            </div>
          </div>

          {isRecording ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleStopRecording}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
            >
              <Square className="h-3.5 w-3.5" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleStartRecording}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              <Radio className="h-3.5 w-3.5" />
              Start
            </button>
          )}
        </div>

        {previewUrl && recordedBlob ? (
          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950 p-3">
            <p className="text-xs font-semibold text-slate-200">Recording Preview</p>
            <video src={previewUrl} controls className="w-full rounded-lg bg-black" />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400">{formatFileSize(recordedBlob.size)}</span>
              <button
                type="button"
                disabled={uploading}
                onClick={handleUploadRecording}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                <Upload className="h-3.5 w-3.5" />
                {uploading ? 'Uploading...' : 'Upload Recording'}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Saved Sessions ({recordings.length})
        </p>

        {recordings.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">No recordings for this meeting yet.</p>
        ) : (
          recordings.map((rec) => {
            const starterId = rec.startedBy?._id || rec.startedBy;
            const canDelete = isHost || starterId === currentUserId;

            return (
              <div
                key={rec._id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-xs font-semibold text-white">
                      {rec.originalName || 'Recording Session'}
                    </span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] capitalize text-slate-300">
                      {rec.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {formatDuration(rec.duration)} · {formatDateTime(rec.startedAt)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {rec.status === 'uploaded' ? (
                    <button
                      type="button"
                      onClick={() => handleDownload(rec)}
                      className="rounded-lg bg-slate-800 p-2 text-blue-400 hover:bg-slate-700"
                      title="Download recording"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                  {canDelete ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(rec)}
                      className="rounded-lg bg-slate-800 p-2 text-rose-400 hover:bg-rose-500/20"
                      title="Delete recording"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default RecordingControls;
