import { CloseIcon, InfoIcon } from "./icons";

interface SnackbarProps {
  message: string;
  onDismiss: () => void;
}

export default function Snackbar({ message, onDismiss }: SnackbarProps) {
  return (
    <div className="pointer-events-none fixed right-4 top-4 z-50 flex justify-end">
      <div className="animate-fade-in-up pointer-events-auto flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 shadow-elevated">
        <InfoIcon className="mt-0.5 flex-shrink-0 text-brand-500" />
        <p className="max-w-xs leading-snug">{message}</p>
        <button
          onClick={onDismiss}
          aria-label="Dismiss"
          className="flex-shrink-0 text-brand-400 transition-colors hover:text-brand-700"
        >
          <CloseIcon />
        </button>
      </div>
    </div>
  );
}
