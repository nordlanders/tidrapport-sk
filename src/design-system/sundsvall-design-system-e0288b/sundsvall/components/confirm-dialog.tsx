import { Button, Modal } from "@sk-web-gui/react";
import React from "react";

export interface ConfirmDialogProps {
  /** Whether the dialog is open. */
  show: boolean;
  /** Dialog title. */
  title: string;
  /** Explanation of what will happen. */
  message: React.ReactNode;
  /** Confirm button text. @default "Bekräfta" */
  confirmLabel?: string;
  /** Cancel button text. @default "Avbryt" */
  cancelLabel?: string;
  /** "error" for destructive actions. @default "primary" */
  variant?: "primary" | "error";
  /** Shows a spinner on the confirm button. @default false */
  loading?: boolean;
  /** Called when the user confirms. */
  onConfirm: () => void;
  /** Called when the user cancels or closes. */
  onCancel: () => void;
}

/** Egen komponent: deklarativ bekräftelsedialog byggd på officiella `Modal`. Ersätter officiella `useConfirm`, vars provider gör sidan oklickbar efter SSR-hydrering. */
export function ConfirmDialog({
  show,
  title,
  message,
  confirmLabel = "Bekräfta",
  cancelLabel = "Avbryt",
  variant = "primary",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal show={show} label={title} onClose={onCancel} closeLabel="Stäng" className="max-w-[48rem]">
      <Modal.Content>
        <div className="text-base text-dark-secondary">{message}</div>
      </Modal.Content>
      <Modal.Footer className="flex gap-12 justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button color={variant === "error" ? "error" : "vattjom"} onClick={onConfirm} loading={loading} loadingText="Vänta">
          {confirmLabel}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
