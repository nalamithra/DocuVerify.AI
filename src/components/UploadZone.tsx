import { useCallback, useState } from 'react';
import { UploadCloud, ImageIcon, X, AlertCircle } from 'lucide-react';

interface UploadZoneProps {
  onFileSelected: (file: File) => void;
  previewUrl: string | null;
  onReset: () => void;
  disabled?: boolean;
}

const ACCEPTED = ['image/jpeg', 'image/jpg', 'image/png'];
const MAX_SIZE = 10 * 1024 * 1024; // 10MB

export function UploadZone({
  onFileSelected,
  previewUrl,
  onReset,
  disabled,
}: UploadZoneProps) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validate = useCallback((file: File): string | null => {
    if (!ACCEPTED.includes(file.type)) {
      return 'Only JPG, JPEG, and PNG image files are supported.';
    }
    if (file.size > MAX_SIZE) {
      return 'File is too large. Maximum size is 10MB.';
    }
    return null;
  }, []);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      setError(null);
      if (!files || files.length === 0) return;
      const file = files[0];
      const err = validate(file);
      if (err) {
        setError(err);
        return;
      }
      onFileSelected(file);
    },
    [onFileSelected, validate],
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragging(false);
      if (disabled) return;
      handleFiles(e.dataTransfer.files);
    },
    [disabled, handleFiles],
  );

  // If we have a preview, show it instead of the dropzone.
  if (previewUrl) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-slate-700 bg-slate-800/50">
        <img
          src={previewUrl}
          alt="Uploaded document preview"
          className="mx-auto max-h-[420px] w-full object-contain"
        />
        <button
          onClick={onReset}
          disabled={disabled}
          className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900/80 px-3 py-1.5 text-sm font-medium text-white backdrop-blur hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <X className="h-4 w-4" />
          Remove
        </button>
      </div>
    );
  }

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => !disabled && document.getElementById('dva-file-input')?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed px-6 py-16 text-center transition-colors ${
          dragging
            ? 'border-teal-400 bg-teal-400/5'
            : 'border-slate-600 bg-slate-800/30 hover:border-slate-500 hover:bg-slate-800/50'
        } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-800">
          {dragging ? (
            <UploadCloud className="h-8 w-8 text-teal-400" />
          ) : (
            <ImageIcon className="h-8 w-8 text-slate-400" />
          )}
        </div>
        <div>
          <p className="text-base font-medium text-slate-200">
            Drag &amp; drop your document here
          </p>
          <p className="mt-1 text-sm text-slate-400">
            or <span className="text-teal-400">click to browse</span> — JPG, PNG up to 10MB
          </p>
        </div>
        <input
          id="dva-file-input"
          type="file"
          accept=".jpg,.jpeg,.png,image/jpeg,image/png"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>
      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}
