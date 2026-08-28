import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import prisma from "./prisma";
import bcrypt from "bcryptjs";
import { loadEnvConfig } from '@next/env';
import fs from 'node:fs';

const projectDir = process.cwd();
loadEnvConfig(projectDir);

const debugReport = (hypothesisId: string, location: string, msg: string, data: Record<string, unknown> = {}, runId = 'post-fix') => {
  const envPath = '.dbg/login-auth-mask.env';
  let url = 'http://127.0.0.1:7777/event';
  let sessionId = 'login-auth-mask';

  try {
    const env = fs.readFileSync(envPath, 'utf8');
    url = env.match(/DEBUG_SERVER_URL=(.+)/)?.[1]?.trim() || url;
    sessionId = env.match(/DEBUG_SESSION_ID=(.+)/)?.[1]?.trim() || sessionId;
  } catch {}

  void fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId,
      runId,
      hypothesisId,
      location,
      msg: `[DEBUG] ${msg}`,
      data,
      ts: Date.now(),
    }),
  }).catch(() => {});
};

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        // #region debug-point A:authorize-entry
        debugReport('A', 'lib/authOptions.ts:authorize:entry', 'authorize entered', {
          hasEmail: Boolean(credentials?.email),
          hasPassword: Boolean(credentials?.password),
          emailType: typeof credentials?.email,
          passwordLength: credentials?.password?.length ?? null,
        });
        // #endregion

        if (!credentials?.email || !credentials?.password) {
          // #region debug-point A:missing-credentials
          debugReport('A', 'lib/authOptions.ts:authorize:missing', 'missing credentials', {
            hasEmail: Boolean(credentials?.email),
            hasPassword: Boolean(credentials?.password),
          });
          // #endregion
          throw new Error("Invalid credentials");
        }

        const adminEmail = process.env.ADMIN_EMAIL?.trim();
        const adminPassword = process.env.ADMIN_PASSWORD?.trim();

        // #region debug-point B:admin-branch-check
        debugReport('B', 'lib/authOptions.ts:authorize:admin-branch', 'checked admin branch', {
          hasAdminEmail: Boolean(adminEmail),
          hasAdminPassword: Boolean(adminPassword),
          emailMatchesAdmin: credentials.email === adminEmail,
        });
        // #endregion

        if (adminEmail && adminPassword && credentials.email === adminEmail) {
          // #region debug-point B:admin-password-compare
          debugReport('B', 'lib/authOptions.ts:authorize:admin-password', 'admin password branch', {
            passwordMatchesAdmin: credentials.password === adminPassword,
          });
          // #endregion
          if (credentials.password === adminPassword) {
            const returnObj = {
              id: 'env-admin',
              name: 'System Admin',
              email: adminEmail,
              role: 'ADMIN',
              status: 'ACTIVE'
            };

            // #region debug-point B:admin-return
            debugReport('B', 'lib/authOptions.ts:authorize:admin-return', 'returning env admin user without db dependency', {
              userId: returnObj.id,
              role: returnObj.role,
              status: returnObj.status,
            });
            // #endregion
            return returnObj;
          } else {
            // #region debug-point B:admin-password-invalid
            debugReport('B', 'lib/authOptions.ts:authorize:admin-invalid', 'admin password mismatch');
            // #endregion
            throw new Error("Invalid admin password");
          }
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email }
        }) || await prisma.user.findFirst({
          where: { name: { equals: credentials.email, mode: 'insensitive' } }
        });

        // #region debug-point D:user-lookup
        debugReport('D', 'lib/authOptions.ts:authorize:user-lookup', 'user lookup finished', {
          foundUser: Boolean(user),
          userId: user?.id ?? null,
          hasPasswordHash: Boolean(user?.passwordHash),
          role: user?.role ?? null,
          status: user?.status ?? null,
        });
        // #endregion

        if (!user || !user.passwordHash) {
          // #region debug-point D:user-missing
          debugReport('D', 'lib/authOptions.ts:authorize:user-missing', 'user missing or password hash absent', {
            foundUser: Boolean(user),
            hasPasswordHash: Boolean(user?.passwordHash),
          });
          // #endregion
          throw new Error("Invalid credentials");
        }

        const isCorrectPassword = await bcrypt.compare(
          credentials.password,
          user.passwordHash
        );

        // #region debug-point D:password-compare
        debugReport('D', 'lib/authOptions.ts:authorize:password-compare', 'password comparison finished', {
          isCorrectPassword,
          userId: user.id,
        });
        // #endregion

        if (!isCorrectPassword) {
          throw new Error("Invalid credentials");
        }

        const returnUser = {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status
        };

        // #region debug-point B:user-return
        debugReport('B', 'lib/authOptions.ts:authorize:user-return', 'returning user from authorize', {
          userId: returnUser.id,
          role: returnUser.role,
          status: returnUser.status,
        });
        // #endregion

        return returnUser;
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      // #region debug-point C:jwt-callback-entry
      debugReport('C', 'lib/authOptions.ts:callbacks:jwt', 'jwt callback entered', {
        hasUser: Boolean(user),
        tokenSub: token?.sub ?? null,
        userId: (user as { id?: string } | undefined)?.id ?? null,
      });
      // #endregion
      if (user) {
        token.role = user.role;
        token.status = user.status;
      }
      return token;
    },
    async session({ session, token }) {
      // #region debug-point C:session-callback-entry
      debugReport('C', 'lib/authOptions.ts:callbacks:session', 'session callback entered', {
        hasSessionUser: Boolean(session.user),
        tokenRole: token?.role ?? null,
        tokenStatus: token?.status ?? null,
      });
      // #endregion
      if (token && session.user) {
        session.user.role = token.role as string;
        session.user.status = token.status as string;
      }
      return session;
    }
  },
  pages: {
    signIn: '/login',
  },
  session: {
    strategy: "jwt",
  },
  secret: process.env.NEXTAUTH_SECRET || "netprovider_super_secret_key_2026",
};


