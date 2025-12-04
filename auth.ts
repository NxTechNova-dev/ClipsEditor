import NextAuth from 'next-auth'
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "./lib/prisma";
import { Role } from './lib/constants';
import { User } from 'next-auth';

let bcryptModule: typeof import('bcryptjs') | null = null;

const loadBcrypt = async () => {
  if (!bcryptModule) {
    bcryptModule = await import('bcryptjs');
  }
  return bcryptModule;
};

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

// Check for required environment variables
if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
  console.warn("Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET environment variables. Google login will not work.");
}

export const { auth, handlers, signIn, signOut } = NextAuth({
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      authorization: {
        params: {
          prompt: "consent",
          access_type: "offline",
          response_type: "code"
        }
      }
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

          const bcrypt = await loadBcrypt();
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

      // For OAuth providers (Google), ensure user exists in database
      if (account?.provider === "google" && user.email) {
        console.log("Google sign-in for email:", user.email);

        try {
          // Check if user exists in our database
          const existingUser = await prisma.user.findUnique({
            where: { email: user.email as string },
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              profileImage: true
            }
          });

          if (!existingUser) {
            console.log("Creating new Google user with role USER");
            // Create new user in our database
            const newUser = await prisma.user.create({
              data: {
                email: user.email as string,
                name: user.name || "",
                profileImage: user.image || "",
                role: Role.USER, // Explicitly set role for new users
                createdAt: new Date(),
                updatedAt: new Date()
              }
            });

            console.log("New user created:", newUser.id);
            // Update the user object with database ID and role
            user.id = newUser.id;
            user.role = Role.USER as any;

            return true;
          } else {
            console.log("Existing Google user found:", existingUser.id);
            // Update the user object with database info
            user.id = existingUser.id;
            user.role = normalizeRole(existingUser.role);

            // Update profile image if we have a new one from Google
            if (user.image && user.image !== existingUser.profileImage) {
              await prisma.user.update({
                where: { id: existingUser.id },
                data: { profileImage: user.image }
              });
            }

            return true;
          }
        } catch (error) {
          console.error("❌ Error in Google Sign In DB operation:", error);
          console.error("Error details:", error instanceof Error ? error.message : String(error));

          // Check if it's a connection error
          const errorMessage = error instanceof Error ? error.message : String(error);
          if (errorMessage.includes("connect") || errorMessage.includes("ECONNREFUSED") || errorMessage.includes("database")) {
            console.error("🔴 DATABASE CONNECTION FAILED - Please ensure:");
            console.error("  1. PostgreSQL is running");
            console.error("  2. DATABASE_URL is correct in .env");
            console.error("  3. Database 'editur_ai' exists");
          }

          // Return false to deny sign in if DB operation fails
          // This prevents creating a session with a user that doesn't exist in DB
          return false;
        }
      }

      return true;
    },
    async session({ session, token }) {
      // console.log("Session callback - token:", token?.sub);

      if (session.user && token) {
        // Set user ID from token
        session.user.id = token.sub as string;
        session.user.role = normalizeRole(token.role);

        // console.log("Session - assigned user ID:", session.user.id);
        // console.log("Session - assigned user role:", session.user.role);

        // Get fresh user data from database to ensure accuracy
        await safePrismaOperation(async () => {
          const userData = await prisma.user.findUnique({
            where: { id: token.sub as string },
            select: {
              role: true,
              profileImage: true,
              name: true,
              email: true,
              stripeCustomerId: true
            }
          });

          if (userData) {
            // Update session with latest database info
            session.user.role = normalizeRole(userData.role);
            session.user.stripeCustomerId = userData.stripeCustomerId;
            if (userData.profileImage) {
              session.user.image = userData.profileImage;
            }
            if (userData.name) {
              session.user.name = userData.name;
            }
            if (userData.email) {
              session.user.email = userData.email;
            }
          }
        });
      }

      return session;
    },
    async jwt({ token, user, trigger, session }) {
      // On initial sign in, store user info in token
      if (user) {
        token.sub = user.id;
        token.role = normalizeRole(user.role);

        console.log("JWT - storing user info:", {
          id: user.id,
          role: token.role
        });
      }

      // Handle session updates
      if (trigger === "update" && session) {
        if (session.user?.name) token.name = session.user.name;
        if (session.user?.email) token.email = session.user.email;
        if (session.user?.image) token.picture = session.user.image;

        // Update database
        await safePrismaOperation(async () => {
          const updateData: Record<string, any> = {
            updatedAt: new Date()
          };

          if (session.user?.name) updateData.name = session.user.name;
          if (session.user?.email) updateData.email = session.user.email;
          if (session.user?.image) updateData.profileImage = session.user.image;

          await prisma.user.update({
            where: { id: token.sub as string },
            data: updateData
          });
        });
      }

      return token;
    }
  },
  pages: {
    signIn: '/login',
    error: '/auth-error',
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60, // 24 hours
  },
  debug: process.env.NODE_ENV === 'development',
})