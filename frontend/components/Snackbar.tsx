import { CheckCircleIcon, CloseIcon, InfoIcon } from "./icons";

interface SnackbarProps {
  message: string;
  onDismiss: () => void;
  variant?: "info" | "success";
}

const VARIANT_STYLES = {
  info: {
    container: "border-brand-200 bg-brand-50 text-brand-800",
    icon: "text-brand-500",
    dismiss: "text-brand-400 hover:text-brand-700",
    Icon: InfoIcon,
  },
  success: {
    container: "border-emerald-200 bg-emerald-50 text-emerald-800",
    icon: "text-emerald-500",
    dismiss: "text-emerald-400 hover:text-emerald-700",
    Icon: CheckCircleIcon,
  },
} as const;

export default function Snackbar({ message, onDismiss, variant = "info" }: SnackbarProps) {
  const styles = VARIANT_STYLES[variant];
  const Icon = styles.Icon;

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-50 flex justify-end">
      <div
        className={`animate-fade-in-up pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-elevated ${styles.container}`}
      >
        <Icon className={`mt-0.5 flex-shrink-0 ${styles.icon}`} />
        <p className="max-w-xs leading-snug">{message}</p>
        <button
          onClick={onDismiss}
          aria-label="Dismiss"
          className={`flex-shrink-0 transition-colors ${styles.dismiss}`}
        >
          <CloseIcon />
        </button>
      </div>
    </div>
  );
}
