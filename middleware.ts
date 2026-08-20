import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const path = req.nextUrl.pathname;

    // Root path redirect
    if (path === '/') {
      if (token?.role === 'ADMIN') {
        return NextResponse.redirect(new URL('/admin', req.url));
      }
      return NextResponse.redirect(new URL('/customer', req.url));
    }

    // Admin routes protection
    if (path.startsWith('/admin') && token?.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/customer', req.url));
    }

    // Customer routes protection
    if (path.startsWith('/customer') && token?.role !== 'CUSTOMER') {
      return NextResponse.redirect(new URL('/admin', req.url));
    }
    
    // Auth routes handling if logged in
    if (path.startsWith('/login') || path.startsWith('/register')) {
       if (token) {
          if (token.role === 'ADMIN') {
             return NextResponse.redirect(new URL('/admin', req.url));
          }
          return NextResponse.redirect(new URL('/customer', req.url));
       }
    }
  },
  {
    callbacks: {
      authorized: ({ req, token }) => {
        const path = req.nextUrl.pathname;
        if (path.startsWith('/admin') || path.startsWith('/customer') || path === '/') {
          return !!token;
        }
        return true; // Allow access to public routes
      },
    },
    secret: process.env.NEXTAUTH_SECRET || "netprovider_super_secret_key_2026",
  }
);

export const config = {
  matcher: ['/', '/admin/:path*', '/customer/:path*', '/login', '/register'],
};
