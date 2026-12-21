export function PanelBrand() {
  return (
    <div className="flex items-center gap-2.5 px-2 py-1">
      <img
        src={`${import.meta.env.BASE_URL}favicon.svg`}
        alt="هنی‌چی"
        className="size-8 shrink-0"
      />
      <div className="flex flex-col leading-tight">
        <span className="text-sm font-bold text-foreground">هنی‌چی</span>
        <span className="text-xs text-muted-foreground">پنل مدیریت</span>
      </div>
    </div>
  )
}
