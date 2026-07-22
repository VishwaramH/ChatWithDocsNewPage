interface SnackbarProps {
  message: string;
  onDismiss: () => void;
}

export default function Snackbar({ message, onDismiss }: SnackbarProps) {
  return (
    <div className="pointer-events-none fixed right-4 top-4 z-50 flex justify-end">
      <div className="pointer-events-auto flex items-start gap-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 shadow-lg">
        <svg
          className="mt-0.5 h-4 w-4 flex-shrink-0 text-brand-500"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="11" x2="12" y2="16" />
          <line x1="12" y1="8" x2="12" y2="8" />
        </svg>
        <p className="max-w-xs leading-snug">{message}</p>
        <button
          onClick={onDismiss}
          aria-label="Dismiss"
          className="flex-shrink-0 text-brand-400 transition-colors hover:text-brand-700"
        >
          &times;
        </button>
      </div>
    </div>
  );
}
