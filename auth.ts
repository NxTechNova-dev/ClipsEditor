import NextAuth from 'next-auth'
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "./lib/prisma";
import bcrypt from "bcryptjs";
import { Role } from './lib/constants';
import { User } from 'next-auth';

// Add a helper function for normalizing roles at the top of the file
const normalizeRole = (role: any): Role => {
  if (!role) return Role.USER;
  
  // Handle string values
  if (typeof role === 'string') {
    return role.toUpperCase() === 'ADMIN' ? Role.ADMIN : Role.USER;
  }
  
  // Handle enum values or objects
  return role === Role.ADMIN ? Role.ADMIN : Role.USER;
};

// Improved helper function to safely use Prisma with better error handling
const safePrismaOperation = async (operation: () => Promise<any>, fallback: any = null) => {
  // Always check if we're in a browser environment first
  if (typeof window !== 'undefined') {
    console.warn("Prisma operation attempted in browser environment, skipped");
    return fallback;
  }
  
  try {
    return await operation();
  } catch (error) {
    // Check specifically for browser environment errors
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (
      errorMessage.includes("browser environment") || 
      errorMessage.includes("PrismaClient is unable to run")
    ) {
      console.warn("Prisma browser environment error caught:", errorMessage);
      return fallback;
    }
    
    console.error("Error in Prisma operation:", error);
    return fallback;
  }
};

export const { auth, handlers, signIn, signOut } = NextAuth({
    adapter: PrismaAdapter(prisma),
    providers: [
        GoogleProvider({
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET
        }),
        CredentialsProvider({
          name: "Credentials",
          credentials: {
            email: { label: "Email", type: "email" },
            password: { label: "Password", type: "password" }
          },
          async authorize(credentials, request) {
            if (!credentials?.email || !credentials?.password) {
              return null;
            }

            try {
              if (typeof window !== 'undefined') {
                throw new Error("Cannot authenticate in browser environment");
              }
              
              const user = await prisma.user.findUnique({
                where: {
                  email: credentials.email as string
                }
              });

              if (!user || !user.password) {
                return null;
              }

              const passwordMatches = await bcrypt.compare(
                credentials.password as string, 
                user.password
              );

              if (!passwordMatches) {
                return null;
              }

              return {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role as Role | undefined,
                image: user.profileImage
              };
            } catch (error) {
              console.error("Error during credential login:", error);
              return null;
            }
          }
        })
      ],
    trustHost: true,
    callbacks: {
      async signIn({ user, account, profile }) {
        console.log("SignIn callback started for provider:", account?.provider);
        
        // For credentials provider, user is already validated
        if (account?.provider === "credentials") {
          console.log("Credentials provider - sign in successful");
          return true;
        }

        // For OAuth providers (Google), ensure user has proper role
        if (account?.provider === "google" && user.email) {
          console.log("Google sign-in for email:", user.email);
          
          return await safePrismaOperation(async () => {
            // Check if user exists in our database
            const existingUser = await prisma.user.findUnique({
              where: { email: user.email as string },
              select: { id: true, role: true }
            });

            // If user doesn't exist, the adapter will create them
            // We need to update the role after creation
            if (!existingUser) {
              console.log("New Google user will be created by adapter");
              // The adapter will create the user, we'll set the role in the session callback
            } else {
              console.log("Existing user found:", existingUser.id);
            }
            
            return true;
          }, true);
        }

        return true;
      },
      async session({ session, user }) {
        console.log("Session callback - user from DB:", user?.id);
        
        if (session.user && user) {
          // With Prisma Adapter, we get the user from the database directly
          session.user.id = user.id;
          session.user.role = normalizeRole(user.role);
          
          console.log("Session - assigned user ID:", session.user.id);
          console.log("Session - assigned user role:", session.user.role);
          
          // Ensure new OAuth users have default role
          if (!user.role) {
            console.log("User has no role, setting default USER role");
            await safePrismaOperation(async () => {
              await prisma.user.update({
                where: { id: user.id },
                data: { role: Role.USER }
              });
            });
            session.user.role = Role.USER;
          }
        }
        
        console.log("Final session state:", {
          id: session.user?.id,
          email: session.user?.email,
          role: session.user?.role
        });
        
        return session;
      },
    },
    pages: {
      signIn: '/login',
      error: '/unauthorized',
    },
    session: {
      strategy: "database",
      maxAge: 30 * 24 * 60 * 60, // 30 days
      updateAge: 24 * 60 * 60, // 24 hours
    },
    debug: process.env.NODE_ENV === 'development',
})