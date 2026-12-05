import { useState } from 'react';
import { Download, FileText, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { fileService } from '../../services/fileService.js';
import { formatDateTime, formatFileSize } from '../../utils/formatDate.js';

export const FileSharing = ({
  meetingId,
  files,
  currentUserId,
  isHost,
  onFilesRefresh,
  onClose
}) => {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadProgress(25);
    setError('');

    const progressTimer = setInterval(() => {
      setUploadProgress((prev) => (prev < 85 ? prev + 15 : prev));
    }, 180);

    try {
      await fileService.uploadFile(meetingId, file);
      setUploadProgress(100);
      await onFilesRefresh?.();
      toast.success(`Shared "${file.name}" with the meeting`);
    } catch (err) {
      const msg = err.message || 'File upload failed';
      setError(msg);
      toast.error(msg);
    } finally {
      clearInterval(progressTimer);
      setTimeout(() => {
        setUploading(false);
        setUploadProgress(0);
      }, 300);
      e.target.value = '';
    }
  };

  const handleDownload = async (file) => {
    try {
      await fileService.downloadFile(file._id, file.originalName);
    } catch (err) {
      toast.error(err.message || 'Download failed');
    }
  };

  const handleDelete = async (file) => {
    try {
      await fileService.deleteFile(file._id);
      await onFilesRefresh?.();
      toast.success('Shared file deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete file');
    }
  };

  return (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
        <h2 className="text-sm font-semibold">Shared Files ({files.length})</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-slate-800 p-4">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-4 text-center transition hover:border-blue-500 hover:bg-slate-950">
          <Upload className="h-5 w-5 text-blue-400" />
          <span className="text-xs font-medium text-slate-200">
            {uploading ? 'Uploading file...' : 'Click to upload and share a file'}
          </span>
          <span className="text-[11px] text-slate-400">
            PDF, Docs, Sheets, Slides, Images, Zip, Audio/Video (max 25MB)
          </span>
          <input type="file" onChange={handleUpload} disabled={uploading} className="hidden" />
        </label>

        {uploading ? (
          <div className="mt-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-blue-500 transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p className="mt-1 text-right text-[11px] text-slate-400">{uploadProgress}%</p>
          </div>
        ) : null}

        {error ? <p className="mt-2 text-xs text-rose-400">{error}</p> : null}
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
        {files.length === 0 ? (
          <div className="py-10 text-center">
            <FileText className="mx-auto h-8 w-8 text-slate-600" />
            <p className="mt-2 text-xs text-slate-400">No files shared in this meeting yet.</p>
          </div>
        ) : (
          files.map((file) => {
            const uploaderId = file.uploadedBy?._id || file.uploadedBy;
            const canDelete = isHost || uploaderId === currentUserId;

            return (
              <div
                key={file._id}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{file.originalName}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {file.uploadedBy?.name || 'Participant'} · {formatFileSize(file.size)}
                    </p>
                    <p className="text-[10px] text-slate-500">{formatDateTime(file.createdAt)}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDownload(file)}
                      className="rounded-lg bg-slate-800 p-2 text-blue-400 transition hover:bg-slate-700"
                      title="Download file"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    {canDelete ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(file)}
                        className="rounded-lg bg-slate-800 p-2 text-rose-400 transition hover:bg-rose-500/20"
                        title="Delete file"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default FileSharing;
