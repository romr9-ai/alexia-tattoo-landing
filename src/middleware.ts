import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  let userEmail: string | undefined;
  let hasSession = false;

  try {
    if (!supabaseUrl || !supabaseAnonKey) {
      console.error(
        "Missing environment variables: NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY"
      );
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

      userEmail = user?.email?.toLowerCase().trim();
      hasSession = Boolean(user);
    }
  } catch (error) {
    console.error("Supabase middleware error:", error);
  }

  const adminEmailRaw = process.env.ADMIN_EMAIL;
  const adminEmail = adminEmailRaw?.toLowerCase().trim();

  console.log(`Usuario intentando entrar: ${userEmail ?? "sin sesion"}`);
  console.log(`Email esperado: ${adminEmail ?? "no configurado"}`);

  const pathname = request.nextUrl.pathname;

  if (pathname.startsWith("/login") && userEmail) {
    const redirectUrl = new URL("/admin/dashboard", request.url);
    const redirectResponse = NextResponse.redirect(redirectUrl);
    response.cookies.getAll().forEach((cookie) =>
      redirectResponse.cookies.set(cookie)
    );
    return redirectResponse;
  }

  if (pathname.startsWith("/admin")) {
    if (!hasSession) {
      const redirectUrl = new URL("/login", request.url);
      const redirectResponse = NextResponse.redirect(redirectUrl);
      response.cookies.getAll().forEach((cookie) =>
        redirectResponse.cookies.set(cookie)
      );
      return redirectResponse;
    }

    if (!adminEmail) {
      console.warn(
        "ADMIN_EMAIL no esta configurado; acceso permitido sin verificacion."
      );
      return response;
    }

    if (userEmail !== adminEmail) {
      const redirectUrl = new URL("/", request.url);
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
