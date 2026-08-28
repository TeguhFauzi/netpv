import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const path = req.nextUrl.pathname;

    // Root -> langsung ke login jika belum login, ke dashboard jika sudah
    if (path === "/") {
      if (token) {
        return NextResponse.redirect(new URL("/dualsync", req.url));
      }
      return NextResponse.redirect(new URL("/login", req.url));
    }

    // /login dan /register sudah tidak digunakan, arahkan ke /login
    if (path.startsWith("/login") || path.startsWith("/register")) {
      if (token) {
        return NextResponse.redirect(new URL("/dualsync", req.url));
      }
      return NextResponse.redirect(new URL("/login", req.url));
    }

    // Area /admin dan /dualsync hanya untuk user yang sudah login
    if (path.startsWith("/admin") || path.startsWith("/dualsync")) {
      if (!token) {
        return NextResponse.redirect(new URL("/login", req.url));
      }
    }
  },
  {
    callbacks: {
      authorized: ({ req, token }) => {
        const path = req.nextUrl.pathname;
        if (path.startsWith("/admin") || path.startsWith("/dualsync")) {
          return !!token;
        }
        return true;
      },
    },
    secret: process.env.NEXTAUTH_SECRET,
  }
);

export const config = {
  matcher: ["/:path*", "/dualsync/:path*"],
};
