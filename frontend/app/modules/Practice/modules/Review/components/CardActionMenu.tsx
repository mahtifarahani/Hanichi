import {MoreHorizontal, PauseCircle, Pencil, Trash2, X} from 'lucide-react';
import {useState} from 'react';
import {
  Button as AriaButton,
  Dialog,
  DialogTrigger,
  Heading,
  Modal,
  ModalOverlay,
  Popover
} from 'react-aria-components';

import {REVIEW_COPY} from '@Practice/constants';

export type CardActionMenuProps = {
  disabled?: boolean;
  onEdit: () => void;
  onSuspend: () => void;
  onDelete: () => void;
};

/** Per-card «…» menu on the review screen: popover on desktop, bottom sheet on mobile. */
export const CardActionMenu = ({disabled, onEdit, onSuspend, onDelete}: CardActionMenuProps) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderItems = (close: () => void) => (
    <>
      <button
        type="button"
        onClick={() => {
          close();
          onEdit();
        }}
        className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink transition outline-none hover:bg-ink/5 focus-visible:ring-2 focus-visible:ring-accent/40 sm:h-9 sm:gap-2 sm:text-xs"
      >
        <Pencil className="size-4 text-ink-soft sm:size-3.5" />
        {REVIEW_COPY.editCard}
      </button>

      <button
        type="button"
        onClick={() => {
          close();
          onSuspend();
        }}
        className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink transition outline-none hover:bg-ink/5 focus-visible:ring-2 focus-visible:ring-accent/40 sm:h-9 sm:gap-2 sm:text-xs"
      >
        <PauseCircle className="size-4 text-ink-soft sm:size-3.5" />
        {REVIEW_COPY.suspendCard}
      </button>

      <button
        type="button"
        onClick={() => {
          close();
          onDelete();
        }}
        className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-danger transition outline-none hover:bg-danger-soft focus-visible:ring-2 focus-visible:ring-accent/40 sm:h-9 sm:gap-2 sm:text-xs"
      >
        <Trash2 className="size-4 sm:size-3.5" />
        {REVIEW_COPY.deleteCard}
      </button>
    </>
  );

  return (
    <>
      {/* Mobile trigger + bottom sheet */}
      <AriaButton
        type="button"
        isDisabled={disabled}
        onPress={() => setMobileOpen(true)}
        aria-label={REVIEW_COPY.menuLabel}
        className="grid size-9 cursor-pointer place-items-center rounded-full text-ink-soft transition outline-none hover:bg-ink/5 hover:text-ink focus-visible:ring-4 focus-visible:ring-accent/30 disabled:opacity-40 sm:hidden"
      >
        <MoreHorizontal className="size-4.5" />
      </AriaButton>

      <ModalOverlay
        isOpen={mobileOpen}
        onOpenChange={setMobileOpen}
        isDismissable
        className="motion-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[2px] sm:hidden"
      >
        <Modal className="motion-sheet flex max-h-[80dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-line bg-surface text-ink shadow-2xl outline-none">
          <Dialog aria-label={REVIEW_COPY.menuLabel} className="flex min-h-0 flex-1 flex-col outline-none">
            {({close}) => (
              <>
                <div className="flex shrink-0 justify-center pt-2.5 pb-1" aria-hidden="true">
                  <span className="h-1 w-10 rounded-full bg-line" />
                </div>
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line/80 px-5 pt-1.5 pb-3">
                  <Heading slot="title" className="text-base font-black text-ink">
                    {REVIEW_COPY.menuLabel}
                  </Heading>
                  <AriaButton
                    type="button"
                    onPress={close}
                    aria-label="بستن"
                    className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-line/80 bg-paper/70 text-ink-soft transition-colors outline-none hover:bg-ink/5 pressed:scale-95 hover:text-ink focus-visible:ring-4 focus-visible:ring-accent/30"
                  >
                    <X className="size-4" />
                  </AriaButton>
                </div>
                <div className="flex flex-col gap-0.5 px-3 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                  {renderItems(close)}
                </div>
              </>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>

      {/* Desktop trigger + popover */}
      <div className="hidden sm:block">
        <DialogTrigger>
          <AriaButton
            type="button"
            isDisabled={disabled}
            aria-label={REVIEW_COPY.menuLabel}
            className="grid size-9 cursor-pointer place-items-center rounded-full text-ink-soft transition outline-none hover:bg-ink/5 hover:text-ink focus-visible:ring-4 focus-visible:ring-accent/30 disabled:opacity-40"
          >
            <MoreHorizontal className="size-4.5" />
          </AriaButton>

          <Popover
            placement="bottom end"
            offset={6}
            className="motion-popover z-50 w-44 rounded-2xl border border-line bg-surface p-1.5 text-ink shadow-xl outline-none"
          >
            <Dialog aria-label={REVIEW_COPY.menuLabel} className="flex flex-col gap-0.5 outline-none">
              {({close}) => renderItems(close)}
            </Dialog>
          </Popover>
        </DialogTrigger>
      </div>
    </>
  );
};
