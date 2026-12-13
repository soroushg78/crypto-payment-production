import * as React from "react"
import { X } from "lucide-react"
import { cn } from "../../utils/cn"

function Dialog({ open, onOpenChange, className, children }) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
        onClick={() => onOpenChange && onOpenChange(false)}
      />
      <div className={cn("relative z-50 w-full max-w-lg", className)}>{children}</div>
    </div>
  )
}

function DialogContent({ className, children, onClose, ...props }) {
  return (
    <div className="relative w-full overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-100 shadow-2xl">
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3.5 top-3.5 z-[70] flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 border border-zinc-700/80 text-zinc-300 shadow-md transition-all hover:text-white hover:bg-zinc-800 hover:border-zinc-500 focus:outline-none cursor-pointer"
          title="بستن پنجره"
        >
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </button>
      )}
      <div
        className={cn(
          "max-h-[90vh] overflow-y-auto p-6",
          className
        )}
        {...props}
      >
        {children}
      </div>
    </div>
  )
}

function DialogHeader({ className, ...props }) {
  return (
    <div
      className={cn("flex flex-col space-y-1.5 text-right mb-4", className)}
      {...props}
    />
  )
}

function DialogTitle({ className, ...props }) {
  return (
    <h2
      className={cn("text-lg font-semibold leading-none tracking-tight text-zinc-100", className)}
      {...props}
    />
  )
}

function DialogDescription({ className, ...props }) {
  return (
    <p
      className={cn("text-sm text-zinc-400", className)}
      {...props}
    />
  )
}

function DialogFooter({ className, ...props }) {
  return (
    <div
      className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2 gap-2 mt-6", className)}
      {...props}
    />
  )
}

export { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter }

