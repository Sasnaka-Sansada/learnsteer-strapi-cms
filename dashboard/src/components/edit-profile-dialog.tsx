"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { updateUserAvatarAction } from "@/actions/auth"
import { useRouter } from "next/navigation"
import { useAuthStore } from "@/features/authentication/store"

interface EditProfileDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentAvatar: string | undefined
}

export function EditProfileDialog({ open, onOpenChange, currentAvatar }: EditProfileDialogProps) {
  const [avatarUrl, setAvatarUrl] = React.useState(currentAvatar || "")
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const router = useRouter()
  const { checkSession } = useAuthStore()

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setIsSubmitting(true)
    
    try {
      const result = await updateUserAvatarAction(avatarUrl)
      if (result.success) {
        await checkSession()
        onOpenChange(false)
        router.refresh()
      } else {
        alert(result.error || "Failed to update avatar")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>Edit Profile</DialogTitle>
            <DialogDescription>
              Update your profile settings. Click save when you're done.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="avatarUrl" className="text-right">
                Avatar URL
              </Label>
              <Input
                id="avatarUrl"
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://example.com/avatar.png"
                className="col-span-3"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
