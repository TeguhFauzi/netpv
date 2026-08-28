import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

// Aplikasi ini hanya untuk 2 akun couple internal:
// SUPERADMIN (tfauzyy) dan ADMIN (amrhdla). Keduanya punya akses & menu yang sama.
const PRIVILEGED_ROLES = ["SUPERADMIN", "ADMIN"];

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const path = req.nextUrl.pathname;
    const isPrivileged = PRIVILEGED_ROLES.includes(token?.role as string);

    // Sudah login lalu membuka halaman auth -> arahkan ke dashboard couple
    if (path.startsWith("/login") || path.startsWith("/register")) {
      if (token) {
        return NextResponse.redirect(new URL("/dualsync", req.url));
      }
      return NextResponse.next();
    }

    // Root -> dashboard couple untuk user yang sudah login
    if (path === "/") {
      if (token) {
        return NextResponse.redirect(new URL("/dualsync", req.url));
      }
      return NextResponse.next();
    }

    // Area /admin dan /dualsync hanya untuk role internal (SUPERADMIN/ADMIN)
    if ((path.startsWith("/admin") || path.startsWith("/dualsync")) && !isPrivileged) {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  },
  {
    callbacks: {
      authorized: ({ req, token }) => {
        const path = req.nextUrl.pathname;
        if (path.startsWith("/admin") || path.startsWith("/dualsync")) {
          return !!token;
        }
        return true; // Halaman publik (landing, login, register) tetap terbuka
      },
    },
    secret: process.env.NEXTAUTH_SECRET || "netprovider_super_secret_key_2026",
  }
);

export const config = {
  matcher: ["/", "/admin/:path*", "/dualsync/:path*", "/login", "/register"],
};
