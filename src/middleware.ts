import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const requireEnv = (name: "SUPABASE_URL" | "SUPABASE_ANON_KEY") => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
};

const supabaseUrl = requireEnv("SUPABASE_URL");
const supabaseAnonKey = requireEnv("SUPABASE_ANON_KEY");

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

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

  const adminEmailRaw = process.env.ADMIN_EMAIL;
  const adminEmail = adminEmailRaw?.toLowerCase().trim();
  const userEmail = user?.email?.toLowerCase().trim();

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
    if (!user) {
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
