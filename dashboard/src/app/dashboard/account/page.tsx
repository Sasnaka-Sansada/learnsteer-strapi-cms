"use client";

import React, { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2Icon, KeyRoundIcon, EyeIcon, EyeOffIcon, UploadIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { changePasswordAction } from "@/actions/users";
import { updateUserAvatarAction } from "@/actions/auth";
import { ChangePasswordSchema } from "@/lib/validations";
import { UploadButton } from "@/lib/uploads";
import { useAuthStore } from "@/features/authentication/store";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useRouter } from "next/navigation";

export default function AccountSettingsPage() {
  const [isPending, startTransition] = useTransition();
  const [showPassword, setShowPassword] = useState(false);
  
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const { currentUser, checkSession } = useAuthStore();
  const router = useRouter();

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const data = { currentPassword, newPassword, confirmPassword };
    const parsed = ChangePasswordSchema.safeParse(data);
    
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }

    startTransition(async () => {
      try {
        const result = await changePasswordAction(data);
        if (result.success) {
          toast.success("Password updated successfully!");
          setCurrentPassword("");
          setNewPassword("");
          setConfirmPassword("");
        } else {
          toast.error(result.error || "Failed to update password");
        }
      } catch (error) {
        toast.error("An unexpected error occurred");
      }
    });
  };

  const handleAvatarUpload = async (url: string) => {
    try {
      const result = await updateUserAvatarAction(url);
      if (result.success) {
        toast.success("Profile picture updated!");
        await checkSession();
        router.refresh();
      } else {
        toast.error(result.error || "Failed to update avatar");
      }
    } catch (error) {
      toast.error("An unexpected error occurred");
    }
  };

  const userInitials = currentUser?.name
    ? currentUser.name.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)
    : "U";

  return (
    <div className="container mx-auto max-w-4xl py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Account Settings</h1>
        <p className="text-muted-foreground mt-2">
          Manage your account settings, including your profile picture and password.
        </p>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        {/* Profile Picture Section */}
        <Card>
          <CardHeader>
            <CardTitle>Profile Picture</CardTitle>
            <CardDescription>
              Upload a new profile picture.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center gap-6">
              <Avatar className="size-24">
                <AvatarImage src={currentUser?.avatar ? (currentUser.avatar.startsWith("http") ? currentUser.avatar : `https://utfs.io/f/${currentUser.avatar}`) : ""} alt={currentUser?.name || "User"} />
                <AvatarFallback className="text-2xl">{userInitials}</AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <UploadButton
                  endpoint="imageUploader"
                  onClientUploadComplete={(res) => {
                    if (res && res[0]) {
                      handleAvatarUpload(res[0].url);
                    }
                  }}
                  onUploadError={(error: Error) => {
                    toast.error(`ERROR! ${error.message}`);
                  }}
                  appearance={{
                    button: "bg-primary text-primary-foreground hover:bg-primary/90 rounded-md px-4 py-2",
                    allowedContent: "hidden"
                  }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Change Password Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRoundIcon className="size-5 text-primary" />
              Change Password
            </CardTitle>
            <CardDescription>
              Update your account password. Must be at least 8 characters.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="currentPassword">Current Password</Label>
                <div className="relative">
                  <Input
                    id="currentPassword"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    disabled={isPending}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowPassword((prev) => !prev)}
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOffIcon className="size-4 text-muted-foreground" />
                    ) : (
                      <EyeIcon className="size-4 text-muted-foreground" />
                    )}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="newPassword">New Password</Label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type={showPassword ? "text" : "password"}
                    placeholder="Create a new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={isPending}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    placeholder="Confirm your new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={isPending}
                  />
                </div>
              </div>

              <div className="pt-2">
                <Button type="submit" disabled={isPending} className="w-full">
                  {isPending && <Loader2Icon className="mr-2 size-4 animate-spin" />}
                  Update Password
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
