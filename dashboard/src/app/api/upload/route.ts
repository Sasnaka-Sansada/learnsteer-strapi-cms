import { NextResponse } from "next/server";
import { cmsFetch } from "@/lib/strapi";

// Image uploads (avatars, images in the lesson editor). The file is passed on
// to Strapi's media library (Cloudflare R2 in production) with the signed-in
// user's session; Strapi checks the type and size.
export async function POST(request: Request) {
  const incoming = await request.formData();
  const files = incoming.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0) {
    return NextResponse.json({ success: false, error: "No file sent." }, { status: 400 });
  }
  const form = new FormData();
  for (const f of files) form.append("files", f, f.name);

  const r = await cmsFetch<{ url: string; name: string }[]>("/upload", { method: "POST", form });
  return NextResponse.json(
    r.success ? { success: true, data: r.data } : { success: false, error: r.error },
    { status: r.success ? 200 : r.status || 500 }
  );
}
