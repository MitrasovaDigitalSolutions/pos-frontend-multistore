import { Suspense } from "react";
import { ManualJournalEditorPage } from "@/features/accounting/components/journals/manual-journal-editor-page";

export default function AdminManualJournalPage() {
    return (
        <div className="flex-1 space-y-4 pt-4">
            <Suspense fallback={null}>
                <ManualJournalEditorPage />
            </Suspense>
        </div>
    );
}
