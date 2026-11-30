"use client";

import * as React from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SearchIcon } from "lucide-react";

interface UserSearchFilterProps {
  totalCount: number;
}

export function UserSearchFilter({ totalCount }: UserSearchFilterProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const currentSearch = searchParams.get("search") || "";
  const currentRole = searchParams.get("role") || "All";

  const [searchVal, setSearchVal] = React.useState(currentSearch);

  // Update local state if URL changes externally (e.g. back/forward navigation)
  React.useEffect(() => {
    setSearchVal(currentSearch);
  }, [currentSearch]);

  // Debounce search update
  React.useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (searchVal) {
        params.set("search", searchVal);
      } else {
        params.delete("search");
      }
      router.push(`${pathname}?${params.toString()}`);
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchVal, searchParams, router, pathname]);

  const handleRoleChange = (role: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (role && role !== "All") {
      params.set("role", role);
    } else {
      params.delete("role");
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="relative w-full sm:w-72">
        <SearchIcon className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
        <Input
          placeholder="Search by name, email, department..."
          value={searchVal}
          onChange={(e) => setSearchVal(e.target.value)}
          className="pl-8 h-9 text-xs"
        />
      </div>

      <div className="flex items-center gap-2">
        <Select value={currentRole} onValueChange={handleRoleChange}>
          <SelectTrigger className="w-48 text-xs h-9">
            <SelectValue placeholder="Filter by Role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All Roles</SelectItem>
            <SelectItem value="Super Administrator">Super Administrators</SelectItem>
            <SelectItem value="Administrator">Administrators</SelectItem>
            <SelectItem value="Developer">Developers</SelectItem>
            <SelectItem value="Content Approver">Content Approvers</SelectItem>
            <SelectItem value="Content Creator">Content Creators</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
