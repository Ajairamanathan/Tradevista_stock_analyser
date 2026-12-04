import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseConfigured()) return NextResponse.json({ configured: false, user: null });
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) console.error("Unable to read current Supabase user.", error.message);
  return NextResponse.json({
    configured: true,
    user: user ? {
      id: user.id,
      email: user.email ?? "",
      fullName: typeof user.user_metadata.full_name === "string" ? user.user_metadata.full_name : "",
      phone: typeof user.user_metadata.phone === "string" ? user.user_metadata.phone : "",
      country: typeof user.user_metadata.country === "string" ? user.user_metadata.country : "US",
    } : null,
  });
}
