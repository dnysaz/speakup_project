"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteClass } from "./actions";
import { ConfirmModal } from "@/components/ui/confirm-modal";

export function DeleteClassForm({
  classId,
  className,
  onDeleted,
}: {
  classId: string;
  className: string;
  onDeleted?: () => void;
}) {
  const router = useRouter();
  const [showConfirm, setShowConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);

    try {
      await deleteClass(classId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to delete class. Please try again."
      );
      setDeleting(false);
      return;
    }

    setShowConfirm(false);
    onDeleted?.();
    router.push("/dashboard");
    setDeleting(false);
  };

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          setShowConfirm(true);
        }}
        className="flex"
      >
        <button
          type="submit"
          className="btn-icon bg-white/20 hover:bg-white/30 text-white"
          title="Delete class"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </form>

      <ConfirmModal
        isOpen={showConfirm}
        onClose={() => {
          if (!deleting) {
            setShowConfirm(false);
            setError(null);
          }
        }}
        onConfirm={handleDelete}
        title="Delete Class"
        message={`Are you sure you want to delete "${className}"? All tasks, students, and submissions in this class will also be permanently deleted. This action cannot be undone.`}
        loading={deleting}
        variant="danger"
        error={error}
      />
    </>
  );
}
