import { Button } from '@bonyad/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@bonyad/ui/dialog'

export function SourceError({ message }: { message?: string }) {
  if (!message) return <span className="text-muted-foreground">—</span>

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label="مشاهدهٔ متن کامل خطا"
            className="max-w-48 justify-start text-destructive"
          />
        }
      >
        <bdi className="truncate">{message}</bdi>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>خطای پردازش منبع</DialogTitle>
          <DialogDescription>
            پیام ثبت‌شده برای آخرین تلاش پردازش
          </DialogDescription>
        </DialogHeader>
        <p
          dir="auto"
          className="max-h-80 overflow-y-auto whitespace-pre-wrap wrap-break-word rounded-lg bg-muted p-3 text-sm"
        >
          {message}
        </p>
      </DialogContent>
    </Dialog>
  )
}
