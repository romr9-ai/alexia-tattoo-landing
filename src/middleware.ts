import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();

  let hasSession = false;
  let userEmail: string | null = null;

  try {
    if (!supabaseUrl || !supabaseAnonKey) {
      console.error(
        "Missing environment variables: NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY"
      );
      const redirectUrl = new URL("/login", request.url);
      return NextResponse.redirect(redirectUrl);
    } else {
      const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
          get(name) {
            return request.cookies.get(name)?.value;
          },
          set(name, value, options) {
            response.cookies.set({ name, value, ...options });
          },
          remove(name, options) {
            response.cookies.set({ name, value: "", ...options, maxAge: 0 });
          },
        },
      });

      const {
        data: { user },
      } = await supabase.auth.getUser();

      hasSession = Boolean(user);
      userEmail = user?.email?.toLowerCase() ?? null;
    }
  } catch (error) {
    console.error("Supabase middleware error:", error);
    const redirectUrl = new URL("/login", request.url);
    return NextResponse.redirect(redirectUrl);
  }

  const pathname = request.nextUrl.pathname;

  const isAdmin = Boolean(adminEmail && userEmail === adminEmail);

  if (pathname.startsWith("/login") && hasSession && isAdmin) {
    const redirectUrl = new URL("/admin/dashboard", request.url);
    const redirectResponse = NextResponse.redirect(redirectUrl);
    response.cookies.getAll().forEach((cookie) =>
      redirectResponse.cookies.set(cookie)
    );
    return redirectResponse;
  }

  if (pathname.startsWith("/admin")) {
    if (!hasSession || !isAdmin) {
      const redirectUrl = new URL("/login", request.url);
      const redirectResponse = NextResponse.redirect(redirectUrl);
      response.cookies.getAll().forEach((cookie) =>
        redirectResponse.cookies.set(cookie)
      );
      return redirectResponse;
    }
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/login"],
};
