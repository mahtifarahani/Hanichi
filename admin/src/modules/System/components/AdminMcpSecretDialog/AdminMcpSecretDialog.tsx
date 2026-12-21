import { createModal, modalDialogProps, useModal } from '@bonyad/ravand/dialog'
import { Alert, AlertDescription, AlertTitle } from '@bonyad/ui/alert'
import { Button } from '@bonyad/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@bonyad/ui/dialog'
import { IconAlertTriangle } from '@tabler/icons-react'

import { absoluteMcpUrl } from '../../format'
import { CopyButton } from '../CopyButton/CopyButton'

/**
 * Shows a freshly created Admin MCP secret exactly once. It is held only in this modal's props:
 * closing the dialog drops it for good.
 */
export const AdminMcpSecretDialog = createModal(
  ({ secret, mcpUrl }: { secret: string; mcpUrl: string }) => {
    const modal = useModal()

    return (
      <Dialog {...modalDialogProps(modal)} disablePointerDismissal>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>توکن Admin MCP ساخته شد</DialogTitle>
            <DialogDescription>
              این توکن را همین حالا کپی کنید و در مدیر رمز یا تنظیمات کلاینت MCP
              خود ذخیره کنید.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <Alert variant="destructive">
              <IconAlertTriangle />
              <AlertTitle>این توکن دیگر نمایش داده نمی‌شود</AlertTitle>
              <AlertDescription>
                پس از بستن این پنجره امکان مشاهده دوباره توکن وجود ندارد. اگر آن
                را گم کنید باید توکن را باطل کرده و توکن جدیدی بسازید. توکن را
                با کسی به اشتراک نگذارید.
              </AlertDescription>
            </Alert>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-foreground">توکن</span>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted p-2">
                <code
                  dir="ltr"
                  className="min-w-0 flex-1 font-mono text-sm break-all text-foreground select-all"
                >
                  {secret}
                </code>
                <CopyButton text={secret} variant="default" />
              </div>
            </div>

            <div className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">آدرس سرور MCP ادمین</span>
              <code
                dir="ltr"
                className="font-mono text-start break-all text-foreground"
              >
                {absoluteMcpUrl(mcpUrl)}
              </code>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" onClick={() => void modal.hide()}>
              توکن را ذخیره کردم
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  },
)
