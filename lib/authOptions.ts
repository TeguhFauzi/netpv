import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import prisma from "./prisma";
import bcrypt from "bcryptjs";
import { loadEnvConfig } from '@next/env';

const projectDir = process.cwd();
loadEnvConfig(projectDir);

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        console.log('[AUTH DEBUG] authorize called');
        console.log('[AUTH DEBUG] credentials email:', JSON.stringify(credentials?.email));
        console.log('[AUTH DEBUG] credentials password length:', credentials?.password?.length);
        
        if (!credentials?.email || !credentials?.password) {
          console.log('[AUTH DEBUG] FAIL: missing email or password');
          throw new Error("Invalid credentials");
        }
        
        // Special case for environment admin credentials
        const adminEmail = process.env.ADMIN_EMAIL?.trim();
        const adminPassword = process.env.ADMIN_PASSWORD?.trim();
        
        console.log('[AUTH DEBUG] ADMIN_EMAIL from env:', JSON.stringify(adminEmail));
        console.log('[AUTH DEBUG] ADMIN_PASSWORD from env:', JSON.stringify(adminPassword));
        console.log('[AUTH DEBUG] email match:', credentials.email === adminEmail);

        if (adminEmail && adminPassword && credentials.email === adminEmail) {
          console.log('[AUTH DEBUG] password match:', credentials.password === adminPassword);
          if (credentials.password === adminPassword) {
            try {
              // Check if admin is in DB, if not, create it
              console.log('[AUTH DEBUG] querying DB for admin user...');
              let user = await prisma.user.findUnique({ where: { email: adminEmail } });
              console.log('[AUTH DEBUG] DB user found:', !!user, user ? user.id : 'N/A');
              
              if (!user) {
                console.log('[AUTH DEBUG] creating admin user...');
                const passwordHash = await bcrypt.hash(adminPassword, 10);
                user = await prisma.user.create({
                  data: {
                    name: 'System Admin',
                    email: adminEmail,
                    passwordHash,
                    role: 'ADMIN',
                    status: 'ACTIVE',
                  }
                });
                console.log('[AUTH DEBUG] admin user created:', user.id);
              }
              
              const returnObj = {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                status: user.status
              };
              console.log('[AUTH DEBUG] returning user:', JSON.stringify(returnObj));
              return returnObj;
            } catch (dbError: any) {
              console.error('[AUTH DEBUG] DB ERROR:', dbError.message);
              console.error('[AUTH DEBUG] DB ERROR stack:', dbError.stack);
              throw dbError;
            }
          } else {
            throw new Error("Invalid admin password");
          }
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email }
        });
        
        if (!user || !user.passwordHash) {
          throw new Error("Invalid credentials");
        }
        
        const isCorrectPassword = await bcrypt.compare(
          credentials.password,
          user.passwordHash
        );
        
        if (!isCorrectPassword) {
          throw new Error("Invalid credentials");
        }
        
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status
        };
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.status = user.status;
      }
      return token;
    },
    async session({ session, token }) {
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
